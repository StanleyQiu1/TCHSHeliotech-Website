import { chromium, webkit } from "@playwright/test";
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { serve } from "../serve.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.VISIT_PORT || 3230);
const RUNS = Number(process.env.RUNS || 3);
const LABEL = process.argv[2] || "visit";
const PAGES = (process.env.PAGES || "index,media,our cars").split(",");
const PROFILES = {
    phone: { engine: chromium, device: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 }, rtt: 100, mbps: 10, cpu: 4 },
    desktop: { engine: chromium, device: { viewport: { width: 1440, height: 900 } }, rtt: 40, mbps: 20, cpu: 1 },
    webkit: { engine: webkit, device: { viewport: { width: 1440, height: 900 } } }
};
const median = values => values.filter(value => value != null).sort((a, b) => a - b)[Math.floor(values.filter(value => value != null).length / 2)] ?? null;

async function visit(browser, profile, name, base) {
    const context = await browser.newContext({ ...profile.device, colorScheme: "dark" });
    const page = await context.newPage();
    const sizes = new Map();
    let bytes = 0;
    let mark = 0;
    await page.addInitScript(() => {
        try { sessionStorage.setItem("hx-net", "full"); } catch {}
        const v = (window.__v = { lcp: 0, shift: 0, gone: null, car: null, blank: 0, frames: 0 });
        const see = (type, fn) => { try { new PerformanceObserver(list => list.getEntries().forEach(fn)).observe({ type, buffered: true }); } catch {} };
        see("largest-contentful-paint", entry => { v.lcp = entry.startTime; });
        see("layout-shift", entry => { if (!entry.hadRecentInput) v.shift += entry.value; });
        const look = () => {
            if (v.gone === null && document.readyState !== "loading" && !document.querySelector(".intro")) v.gone = performance.now();
            if (v.car === null && document.querySelector(".vehicle-story.model-loaded")) v.car = performance.now();
            if (v.count) {
                v.frames++;
                for (const image of document.images) {
                    if (image.complete && image.naturalWidth) continue;
                    const box = image.getBoundingClientRect();
                    if (box.width < 40 || box.bottom < 0 || box.top > innerHeight || box.right < 0 || box.left > innerWidth) continue;
                    if (image.checkVisibility && !image.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
                    v.blank++;
                    break;
                }
            }
            requestAnimationFrame(look);
        };
        requestAnimationFrame(look);
    });
    if (profile.rtt) {
        const cdp = await context.newCDPSession(page);
        await cdp.send("Network.enable");
        await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: profile.rtt, downloadThroughput: profile.mbps * 125000, uploadThroughput: 625000 });
        await cdp.send("Emulation.setCPUThrottlingRate", { rate: profile.cpu });
        cdp.on("Network.responseReceived", event => sizes.set(event.requestId, event.response.url));
        cdp.on("Network.loadingFinished", event => { if (sizes.has(event.requestId)) bytes += event.encodedDataLength; });
    } else {
        page.on("requestfinished", request => request.sizes().then(size => { bytes += size.responseBodySize + size.responseHeadersSize; }, () => {}));
    }
    await page.goto(base + encodeURI(name === "index" ? "" : name), { waitUntil: "load", timeout: 120_000 });
    await page.waitForFunction(() => window.__v.gone !== null, null, { timeout: 60_000 });
    const quick = await page.evaluate(() => scrollY === 0);
    await page.waitForLoadState("networkidle", { timeout: 60_000 }).catch(() => {});
    await page.waitForTimeout(3000);
    mark = bytes;
    const first = await page.evaluate(() => ({ ...window.__v, fcp: performance.getEntriesByName("first-contentful-paint")[0]?.startTime, images: [...document.images].filter(image => image.complete && image.naturalWidth).length, total: document.images.length }));
    await page.evaluate(() => { window.__v.count = true; });
    await page.evaluate(() => new Promise(done => {
        const pace = innerHeight * 1.8;
        const began = performance.now();
        const step = () => {
            const to = ((performance.now() - began) / 1000) * pace;
            (window.HX && window.HX.lenis ? window.HX.lenis.scrollTo(to, { immediate: true }) : scrollTo(0, to));
            if (to < document.documentElement.scrollHeight - innerHeight && to < 80000) requestAnimationFrame(step);
            else done();
        };
        step();
    }));
    await page.waitForTimeout(1500);
    const last = await page.evaluate(() => window.__v);
    await context.close();
    return { fcp: first.fcp, lcp: first.lcp || null, gone: first.gone, car: first.car, shift: first.shift, still: mark / 1024, full: bytes / 1024, blank: (100 * last.blank) / Math.max(1, last.frames), images: first.images, top: quick };
}

const { server } = await Promise.resolve(serve({ port: PORT, cleanUrls: true })).then(value => ({ server: value }));
const out = {};
for (const [key, profile] of Object.entries(PROFILES)) {
    if (process.env.ONLY && !process.env.ONLY.split(",").includes(key)) continue;
    const browser = await profile.engine.launch();
    for (const name of PAGES) {
        const runs = [];
        for (let i = 0; i < RUNS; i++) runs.push(await visit(browser, profile, name, `http://localhost:${PORT}/`).catch(error => ({ error: error.message.split("\n")[0] })));
        const row = {};
        for (const field of ["fcp", "lcp", "gone", "car", "shift", "still", "full", "blank", "images"]) row[field] = median(runs.map(run => run[field] ?? null));
        out[`${key} ${name}`] = row;
        console.log(`${key} ${name}`.padEnd(18), Object.entries(row).map(([field, value]) => `${field} ${value == null ? "-" : field === "shift" ? value.toFixed(3) : Math.round(value)}`).join("  "), runs.filter(run => run.error).map(run => run.error).join(" | "));
    }
    await browser.close();
}
mkdirSync(join(HERE, "results"), { recursive: true });
writeFileSync(join(HERE, "results", `${LABEL}.json`), JSON.stringify(out, null, 2));
server?.close?.();
process.exit();
