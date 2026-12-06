import { createServer } from "node:http";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { extname, join, normalize, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { existsSync } from "node:fs";

const PLAYWRIGHT = process.env.PLAYWRIGHT_MODULE || ["/opt/node-tools/node_modules/playwright/index.mjs"].find(existsSync) || "playwright";
const { chromium } = await import(PLAYWRIGHT);

const here = dirname(fileURLToPath(import.meta.url));
const site = normalize(join(here, "..", ".."));
const sharp = createRequire(join(here, "package.json"))("sharp");

const TYPES = {
    ".html": "text/html",
    ".js": "text/javascript",
    ".glb": "model/gltf-binary",
    ".css": "text/css"
};

const SHOTS = [
    { name: "wide", file: "garage-poster-wide.webp", viewport: { width: 1600, height: 900 }, scale: 1, canvas: [1600, 680], media: "" },
    { name: "narrow", file: "garage-poster-narrow.webp", viewport: { width: 390, height: 844 }, scale: 2, canvas: [390, 440], media: "@media (max-width: 720px)" }
];

const page = ([width, height]) => `<!doctype html>
<html><head><style>html,body{margin:0;background:#020817}canvas{display:block;width:${width}px;height:${height}px}</style></head>
<body><canvas id="garage"></canvas>
<script type="module">
import { createGarage } from "/js/garage-scene.js";
const canvas = document.getElementById("garage");
createGarage(canvas, { reducedMotion: true }).then(api => { window.garage = api; }).catch(error => { window.failure = String(error); });
</script></body></html>`;

const server = createServer(async (request, response) => {
    const url = new URL(request.url, "http://localhost");
    const shot = SHOTS.find(item => url.pathname === `/__poster-${item.name}.html`);
    if (shot) {
        response.writeHead(200, { "content-type": "text/html" });
        response.end(page(shot.canvas));
        return;
    }
    const path = normalize(join(site, decodeURIComponent(url.pathname)));
    if (!path.startsWith(site)) {
        response.writeHead(403).end();
        return;
    }
    try {
        const body = await readFile(path);
        response.writeHead(200, { "content-type": TYPES[extname(path)] || "application/octet-stream" });
        response.end(body);
    } catch {
        response.writeHead(404).end();
    }
});
await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
const origin = `http://127.0.0.1:${server.address().port}`;

const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const outDir = join(site, "images", "garage");
await mkdir(outDir, { recursive: true });
const anchors = {};

for (const shot of SHOTS) {
    const context = await browser.newContext({ viewport: shot.viewport, deviceScaleFactor: shot.scale });
    const tab = await context.newPage();
    const errors = [];
    tab.on("pageerror", error => errors.push(error.message));
    tab.on("console", message => message.type() === "error" && errors.push(message.text()));
    await tab.goto(`${origin}/__poster-${shot.name}.html`);
    await tab.waitForFunction(() => window.garage || window.failure, null, { timeout: 120000 });
    const failure = await tab.evaluate(() => window.failure);
    if (failure) throw new Error(failure);
    await tab.evaluate(scale => new Promise(resolve => {
        const { renderer } = window.garage;
        const canvas = renderer.domElement;
        renderer.setPixelRatio(scale);
        renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
        window.garage.setSway(0.0001);
        requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 300)));
    }), shot.scale);
    const png = await (await tab.$("canvas")).screenshot({ type: "png" });
    const target = join(outDir, shot.file);
    await writeFile(target, await sharp(png).webp({ quality: 78 }).toBuffer());
    anchors[shot.name] = (await tab.evaluate(() => window.garage.anchors())).map(item => ({
        id: item.id,
        gx: `${(item.x * 100).toFixed(1)}%`,
        gy: `${(item.y * 100).toFixed(1)}%`
    }));
    if (errors.length) console.error(shot.name, errors.join("\n"));
    console.log(target);
    await context.close();
}

await browser.close();
server.close();
console.log(JSON.stringify(anchors, null, 2));
