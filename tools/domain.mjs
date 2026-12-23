import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const input = process.argv[2] || "";
const url = URL.canParse(input) ? new URL(input) : null;
if (!url || url.protocol !== "https:" || url.pathname !== "/" || !url.hostname.includes(".") || /(^|\.)(pages\.dev|example\.\w+)$/.test(url.hostname)) {
    console.error("Usage: node tools/domain.mjs https://the-real-domain.com");
    process.exit(1);
}
const origin = url.origin;
const absolute = value => {
    const { pathname, hash } = new URL(value, origin);
    return origin + pathname + hash;
};

const pages = [];
for (const file of readdirSync(ROOT).filter(name => name.endsWith(".html") && name !== "404.html").sort()) {
    const path = join(ROOT, file);
    let html = readFileSync(path, "utf8");
    if (html.includes('http-equiv="refresh"')) continue;
    const page = origin + "/" + (file === "index.html" ? "" : encodeURI(file.slice(0, -5)));
    pages.push(page);
    const previous = html.match(/rel="canonical" href="(https:\/\/[^/"]+\/)/)?.[1] || origin + "/";
    html = html
        .replace(/[ \t]*<(link rel="canonical"|meta property="og:url")[^>]*>\r?\n/g, "")
        .replace(/([ \t]*)<meta property="og:type"/, `$1<link rel="canonical" href="${page}">\n$1<meta property="og:url" content="${page}">\n$&`)
        .replace(/(<meta (?:property="og:image"|name="twitter:image") content=")https:\/\/[^/"]+/g, `$1${origin}`)
        .replace(/(<script type="application\/ld\+json">)([\s\S]*?)(<\/script>)/g, (_, open, json, close) =>
            open + json.replace(/("(?:@id|url|logo)": ")([^"]+)/g, (match, key, value) => value.startsWith("/") || value.startsWith(previous) ? key + absolute(value) : match) + close);
    writeFileSync(path, html);
}

writeFileSync(join(ROOT, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages.map(page => `  <url><loc>${page}</loc></url>`).join("\n")}
</urlset>
`);
writeFileSync(join(ROOT, "robots.txt"), `User-agent: *
Allow: /

Sitemap: ${origin}/sitemap.xml
`);
console.log(`${pages.length} pages, sitemap.xml and robots.txt now use ${origin}`);
