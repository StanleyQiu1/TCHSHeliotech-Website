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
    ".txt": "text/plain; charset=utf-8"
};

const COMPRESS = new Set([".html", ".css", ".js", ".mjs", ".json", ".svg", ".txt", ".glb", ".bin"]);
const NO_STORE = new Set(["/net-probe.bin", "/net-probe-small.txt"]);
const cache = new Map();

function headersFor(path) {
    if (NO_STORE.has(path)) return "no-store";
    if (/^\/(images|models|video)\//.test(path)) return "public, max-age=86400";
    return "public, max-age=0, must-revalidate";
}

function brotli(file, size, mtime) {
    const key = `${file}:${size}:${mtime}`;
    if (!cache.has(key)) cache.set(key, brotliCompressSync(readFileSync(file), { params: { [constants.BROTLI_PARAM_QUALITY]: 5 } }));
    return cache.get(key);
}

export function serve({ port = 3100, compress = true } = {}) {
    const server = createServer((req, res) => {
        const url = new URL(req.url, "http://x");
        let path = decodeURIComponent(url.pathname);
        if (path.endsWith("/")) path += "index.html";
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
            res.writeHead(404, { "content-type": "text/plain" }).end("not found");
            return;
        }
        const ext = extname(file).toLowerCase();
        const head = {
            "content-type": TYPES[ext] || "application/octet-stream",
            "cache-control": headersFor(path),
            "access-control-allow-origin": "*"
        };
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
