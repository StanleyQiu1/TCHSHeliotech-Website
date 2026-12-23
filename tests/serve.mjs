import { createServer } from "node:http";
import { createReadStream, statSync, readFileSync } from "node:fs";
import { extname, join, normalize, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { brotliCompressSync, constants } from "node:zlib";

const ROOT = process.env.SITE_ROOT ? resolve(process.env.SITE_ROOT) : resolve(dirname(fileURLToPath(import.meta.url)), "..");

const TYPES = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".mjs": "text/javascript; charset=utf-8",
    ".json": "application/json",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".avif": "image/avif",
    ".ico": "image/x-icon",
    ".woff2": "font/woff2",
    ".mp4": "video/mp4",
    ".webm": "video/webm",
    ".glb": "model/gltf-binary",
    ".bin": "application/octet-stream",
    ".wasm": "application/wasm",
    ".txt": "text/plain; charset=utf-8"
};

const COMPRESS = new Set([".html", ".css", ".js", ".mjs", ".json", ".svg", ".txt", ".wasm"]);
const DEFAULT_CACHE = "public, max-age=0, must-revalidate";
const cache = new Map();

export function parseHeaders(text) {
    const rules = [];
    let rule = null;
    for (const raw of text.split(/\r?\n/)) {
        if (!raw.trim() || raw.trim().startsWith("#")) continue;
        if (!/^\s/.test(raw)) {
            const escaped = raw.trim().replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/:[A-Za-z]\w*/g, "[^/]+");
            rule = { pattern: new RegExp(`^${escaped}$`), set: [] };
            rules.push(rule);
            continue;
        }
        if (!rule) continue;
        const line = raw.trim();
        if (line.startsWith("! ")) rule.set.push({ detach: line.slice(2).trim().toLowerCase() });
        else {
            const at = line.indexOf(":");
            if (at > 0) rule.set.push({ name: line.slice(0, at).trim().toLowerCase(), value: line.slice(at + 1).trim() });
        }
    }
    return rules;
}

export function applyHeaders(rules, path) {
    const out = {};
    for (const rule of rules) {
        if (!rule.pattern.test(path)) continue;
        for (const step of rule.set) {
            if (step.detach) delete out[step.detach];
            else out[step.name] = out[step.name] ? `${out[step.name]}, ${step.value}` : step.value;
        }
    }
    return out;
}

let rulesCache = { mtime: -1, rules: [] };
function rulesFor() {
    try {
        const file = process.env.HEADERS_FILE ? resolve(process.env.HEADERS_FILE) : join(ROOT, "_headers");
        const mtime = statSync(file).mtimeMs;
        if (mtime !== rulesCache.mtime) rulesCache = { mtime, rules: parseHeaders(readFileSync(file, "utf8")) };
    } catch {
        rulesCache = { mtime: -1, rules: [] };
    }
    return rulesCache.rules;
}

function headersFor(path) {
    return applyHeaders(rulesFor(), path)["cache-control"] || DEFAULT_CACHE;
}

function brotli(file, size, mtime) {
    const key = `${file}:${size}:${mtime}`;
    if (!cache.has(key)) cache.set(key, brotliCompressSync(readFileSync(file), { params: { [constants.BROTLI_PARAM_QUALITY]: 5 } }));
    return cache.get(key);
}

export function serve({ port = 3100, compress = true, cleanUrls = process.env.CLEAN_URLS === "1" } = {}) {
    const server = createServer((req, res) => {
        const url = new URL(req.url, "http://x");
        let path = decodeURIComponent(url.pathname);
        if (cleanUrls && path.endsWith(".html")) {
            res.writeHead(308, { location: encodeURI(path.replace(/(index)?\.html$/, "")) + url.search }).end();
            return;
        }
        if (path.endsWith("/")) path += "index.html";
        if (!extname(path)) path += ".html";
        const file = normalize(join(ROOT, path));
        if (!file.startsWith(ROOT)) {
            res.writeHead(403).end();
            return;
        }
        let stat;
        try {
            stat = statSync(file);
            if (stat.isDirectory()) throw new Error("dir");
        } catch {
            res.writeHead(404, { "content-type": TYPES[".html"] }).end(req.method === "HEAD" ? undefined : readFileSync(join(ROOT, "404.html")));
            return;
        }
        const ext = extname(file).toLowerCase();
        const control = headersFor(path);
        const etag = `"${stat.size.toString(36)}-${Math.round(stat.mtimeMs).toString(36)}"`;
        const head = {
            "content-type": TYPES[ext] || "application/octet-stream",
            "cache-control": control,
            "access-control-allow-origin": "*"
        };
        if (control !== "no-store") head.etag = etag;
        if (head.etag && req.headers["if-none-match"] === etag) {
            res.writeHead(304, head).end();
            return;
        }
        const wantsBr = compress && COMPRESS.has(ext) && /\bbr\b/.test(req.headers["accept-encoding"] || "") && !req.headers.range;
        if (wantsBr) {
            const body = brotli(file, stat.size, stat.mtimeMs);
            res.writeHead(200, { ...head, "content-encoding": "br", "content-length": body.length, vary: "accept-encoding" });
            res.end(req.method === "HEAD" ? undefined : body);
            return;
        }
        const range = req.headers.range && /bytes=(\d*)-(\d*)/.exec(req.headers.range);
        if (range) {
            const start = range[1] ? Number(range[1]) : 0;
            const end = range[2] ? Math.min(Number(range[2]), stat.size - 1) : stat.size - 1;
            res.writeHead(206, { ...head, "accept-ranges": "bytes", "content-range": `bytes ${start}-${end}/${stat.size}`, "content-length": end - start + 1 });
            if (req.method === "HEAD") res.end();
            else createReadStream(file, { start, end }).pipe(res);
            return;
        }
        res.writeHead(200, { ...head, "accept-ranges": "bytes", "content-length": stat.size });
        if (req.method === "HEAD") res.end();
        else createReadStream(file).pipe(res);
    });
    return new Promise(done => server.listen(port, () => done(server)));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const port = Number(process.argv[2] || 3100);
    await serve({ port });
    console.log(`serving ${ROOT} on http://localhost:${port}`);
}
