import { chromium, webkit } from "@playwright/test";
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { serve } from "../serve.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const PORT = 3200;
const BASE = `http://localhost:${PORT}/`;
const RUNS = Number(process.env.RUNS || 3);
const LABEL = process.argv[2] || "run";
const ONLY = process.env.PAGES ? process.env.PAGES.split(",") : null;

const PAGES = ["index.html", "about.html", "The team.html", "our cars.html", "Technical.html", "media.html", "sponsors.html", "Support us.html", "contact.html"]
    .filter(file => !ONLY || ONLY.some(part => file.includes(part)));

const NETWORK = { offline: false, latency: 40, downloadThroughput: (20 * 1e6) / 8, uploadThroughput: (5 * 1e6) / 8 };
const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 };
const DESKTOP = { viewport: { width: 1440, height: 900 } };

const median = values => {
    const sorted = values.filter(value => value != null).sort((a, b) => a - b);
    return sorted.length ? sorted[Math.floor(sorted.length / 2)] : null;
};
const pct = (values, p) => {
    const sorted = values.slice().sort((a, b) => a - b);
    return sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))] : null;
};
const kb = bytes => Math.round(bytes / 1024);

function kind(url, type) {
    const path = new URL(url).pathname.toLowerCase();
    if (/\.(js|mjs)$/.test(path)) return "js";
    if (path.endsWith(".css")) return "css";
    if (/\.(jpe?g|png|webp|avif|svg|gif|ico)$/.test(path)) return "image";
    if (/\.(glb|bin|gltf)$/.test(path)) return "model";
    if (/\.(mp4|webm)$/.test(path)) return "video";
    if (path.endsWith(".woff2")) return "font";
    if (type === "Document" || path.endsWith(".html")) return "html";
    return "other";
}

async function coldLoad(browser, file, device, intro) {
    const context = await browser.newContext({ ...device, colorScheme: "dark" });
    const page = await context.newPage();
    await page.addInitScript(skip => {
        try {
            sessionStorage.setItem("hx-net", "full");
            if (skip) sessionStorage.setItem("hx-intro", "1");
        } catch {}
        window.__lcp = 0;
        new PerformanceObserver(list => {
            for (const entry of list.getEntries()) window.__lcp = entry.startTime;
        }).observe({ type: "largest-contentful-paint", buffered: true });
        window.__cls = 0;
        new PerformanceObserver(list => {
            for (const entry of list.getEntries()) if (!entry.hadRecentInput) window.__cls += entry.value;
        }).observe({ type: "layout-shift", buffered: true });
        window.__long = 0;
        try {
            new PerformanceObserver(list => {
                for (const entry of list.getEntries()) window.__long += Math.max(0, entry.duration - 50);
            }).observe({ type: "longtask", buffered: true });
        } catch {}
    }, !intro);
    const cdp = await context.newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
    await cdp.send("Network.emulateNetworkConditions", NETWORK);
    if (device.isMobile) await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    const requests = new Map();
    let lastByte = 0;
    const start = Date.now();
    cdp.on("Network.responseReceived", event => {
        requests.set(event.requestId, { url: event.response.url, type: event.type, bytes: 0 });
    });
    cdp.on("Network.loadingFinished", event => {
        const entry = requests.get(event.requestId);
        if (entry) entry.bytes = event.encodedDataLength;
        lastByte = Date.now() - start;
    });
    await page.goto(BASE + encodeURI(file), { waitUntil: "load", timeout: 120_000 });
    const loadEvent = Date.now() - start;
    let ready = loadEvent;
    if (intro) {
        await page.waitForFunction(() => !document.querySelector(".intro"), null, { timeout: 60_000 });
        ready = Date.now() - start;
    }
    await page.waitForLoadState("networkidle", { timeout: 120_000 }).catch(() => {});
    const timing = await page.evaluate(() => {
        const nav = performance.getEntriesByType("navigation")[0];
        const fcp = performance.getEntriesByName("first-contentful-paint")[0];
        return { ttfb: nav.responseStart, dcl: nav.domContentLoadedEventEnd, fcp: fcp ? fcp.startTime : null, lcp: window.__lcp || null, cls: window.__cls, blocking: window.__long };
    });
    const totals = {};
    for (const { url, type, bytes } of requests.values()) {
        if (!url.startsWith(BASE)) continue;
        const k = kind(url, type);
        totals[k] = (totals[k] || 0) + bytes;
        totals.all = (totals.all || 0) + bytes;
    }
    await context.close();
    return { ...timing, load: loadEvent, ready, settled: lastByte, requests: requests.size, bytes: totals };
}

async function scrollJank(browser, file, device, name) {
    const context = await browser.newContext({ ...device, colorScheme: "dark" });
    const page = await context.newPage();
    await page.addInitScript(() => {
        try {
            sessionStorage.setItem("hx-net", "full");
            sessionStorage.setItem("hx-intro", "1");
        } catch {}
    });
    await page.goto(BASE + encodeURI(file), { waitUntil: "load", timeout: 120_000 });
    await page.waitForLoadState("networkidle", { timeout: 60_000 }).catch(() => {});
    await page.evaluate(() => new Promise(done => setTimeout(done, 800)));
    const height = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
    await page.mouse.move(device.viewport.width / 2, device.viewport.height / 2);
    await page.evaluate(() => {
        window.__loaf = [];
        try {
            new PerformanceObserver(list => {
                for (const entry of list.getEntries()) {
                    if (entry.duration < 100) continue;
                    window.__loaf.push({ at: Math.round(window.scrollY), ms: Math.round(entry.duration), scripts: entry.scripts.map(script => `${(script.sourceURL || "").split("/").pop()}:${script.sourceFunctionName || script.invoker} ${Math.round(script.duration)}ms`) });
                }
            }).observe({ type: "long-animation-frame" });
        } catch {}
        window.__frames = [];
        let last = performance.now();
        const tick = now => {
            window.__frames.push(now - last);
            last = now;
            if (!window.__stopFrames) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
    });
    const started = Date.now();
    let y = 0;
    while (y < height && Date.now() - started < 45_000) {
        await page.mouse.wheel(0, 120);
        y = await page.evaluate(() => window.scrollY);
    }
    for (let i = 0; i < 10; i++) await page.mouse.wheel(0, -120);
    const frames = await page.evaluate(() => {
        window.__stopFrames = true;
        return window.__frames.slice(2);
    });
    const hitches = await page.evaluate(() => window.__loaf || []);
    const renderer = await page.evaluate(() => {
        const gl = document.createElement("canvas").getContext("webgl");
        const info = gl && gl.getExtension("WEBGL_debug_renderer_info");
        return info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : "unknown";
    });
    await context.close();
    const slow = frames.filter(delta => delta > 25).length;
    return {
        browser: name,
        renderer,
        frames: frames.length,
        p50: +pct(frames, 0.5).toFixed(1),
        p95: +pct(frames, 0.95).toFixed(1),
        p99: +pct(frames, 0.99).toFixed(1),
        worst: +Math.max(...frames).toFixed(1),
        slowShare: +(slow / frames.length * 100).toFixed(1),
        hitches
    };
}

function staticSize() {
    return import("node:child_process").then(({ execSync }) => {
        const root = join(HERE, "..", "..");
        const out = execSync("git ls-files -z -- '*.js' '*.css' '*.html'", { cwd: root }).toString().split("\0").filter(Boolean);
        const own = out.filter(file => !file.startsWith("tests/") && !file.startsWith("tools/") && !file.includes("/vendor/") && !file.startsWith("js/src/") && !file.startsWith("docs/"));
        const lines = execSync(`wc -lc ${own.map(file => `'${file}'`).join(" ")} | tail -1`, { cwd: root }).toString().trim().split(/\s+/);
        return { files: own.length, lines: Number(lines[0]), bytes: Number(lines[1]) };
    });
}

const server = await serve({ port: PORT });
const result = { label: LABEL, at: new Date().toISOString(), network: "20 Mbps down, 40 ms RTT, cache off; phone adds 4x CPU slowdown", pages: {}, scroll: {}, code: await staticSize() };
const chrome = await chromium.launch({ args: ["--enable-gpu", "--ignore-gpu-blocklist"] });
const safari = await webkit.launch();

for (const file of process.env.SCROLL_ONLY ? [] : PAGES) {
    const row = {};
    for (const [device, profile] of [["desktop", DESKTOP], ["phone", PHONE]]) {
        const runs = [];
        for (let i = 0; i < RUNS; i++) runs.push(await coldLoad(chrome, file, profile, false));
        row[device] = {
            ttfb: median(runs.map(r => r.ttfb)), fcp: median(runs.map(r => r.fcp)), lcp: median(runs.map(r => r.lcp)), dcl: median(runs.map(r => r.dcl)),
            load: median(runs.map(r => r.load)), settled: median(runs.map(r => r.settled)), cls: median(runs.map(r => r.cls)), blocking: median(runs.map(r => r.blocking)),
            requests: median(runs.map(r => r.requests)),
            kb: Object.fromEntries(Object.entries(runs[0].bytes).map(([k, v]) => [k, kb(v)]))
        };
    }
    if (file === "index.html") {
        const runs = [];
        for (let i = 0; i < RUNS; i++) runs.push(await coldLoad(chrome, file, DESKTOP, true));
        row.introDesktop = { ready: median(runs.map(r => r.ready)), settled: median(runs.map(r => r.settled)), kb: kb(runs[0].bytes.all) };
    }
    result.pages[file] = row;
    console.log(file, JSON.stringify(row));
}

for (const file of PAGES) {
    result.scroll[file] = {};
    for (const [name, browser] of [["chromium", chrome], ["webkit", safari]]) {
        result.scroll[file][name] = await scrollJank(browser, file, DESKTOP, name);
        console.log("scroll", file, JSON.stringify(result.scroll[file][name]));
    }
}

await chrome.close();
await safari.close();
server.close();
mkdirSync(join(HERE, "results"), { recursive: true });
const out = join(HERE, "results", `${LABEL}.json`);
writeFileSync(out, JSON.stringify(result, null, 2));
console.log("wrote", out);
