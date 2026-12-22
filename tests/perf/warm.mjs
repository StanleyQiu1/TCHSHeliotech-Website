import { chromium, webkit } from "@playwright/test";
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { serve } from "../serve.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.WARM_PORT || 3210);
const BASE = `http://localhost:${PORT}/`;
const RUNS = Number(process.env.RUNS || 3);
const LABEL = process.argv[2] || "warm";
const TOUR = ["index.html", "about.html", "The team.html", "our cars.html", "Technical.html", "media.html", "sponsors.html", "Support us.html", "contact.html"];

const NETWORKS = {
    mobile: { offline: false, latency: 150, downloadThroughput: (9 * 1e6) / 8, uploadThroughput: (2 * 1e6) / 8 },
    desktop: { offline: false, latency: 40, downloadThroughput: (20 * 1e6) / 8, uploadThroughput: (5 * 1e6) / 8 }
};
const DEVICES = {
    mobile: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 },
    desktop: { viewport: { width: 1440, height: 900 } }
};

const median = values => {
    const sorted = values.filter(value => value != null).sort((a, b) => a - b);
    return sorted.length ? sorted[Math.floor(sorted.length / 2)] : null;
};

async function observe(page) {
    await page.addInitScript(() => {
        try {
            sessionStorage.setItem("hx-net", "full");
            sessionStorage.setItem("hx-intro", "1");
        } catch {}
        window.__lcp = 0;
        new PerformanceObserver(list => {
            for (const entry of list.getEntries()) window.__lcp = entry.startTime;
        }).observe({ type: "largest-contentful-paint", buffered: true });
    });
}

async function tour(browserType, name, net) {
    const browser = await browserType.launch();
    const context = await browser.newContext({ ...DEVICES[net], colorScheme: "dark" });
    const page = await context.newPage();
    await observe(page);
    let cdp = null;
    const hits = { network: 0, revalidated: 0, bytes: 0 };
    if (name === "chromium") {
        cdp = await context.newCDPSession(page);
        await cdp.send("Network.enable");
        await cdp.send("Network.emulateNetworkConditions", NETWORKS[net]);
        cdp.on("Network.responseReceived", event => {
            if (event.response.fromDiskCache || event.response.fromServiceWorker || event.response.fromPrefetchCache) return;
            if (!event.response.url.startsWith(BASE)) return;
            hits.network++;
            if (event.response.status === 304) hits.revalidated++;
        });
        cdp.on("Network.loadingFinished", event => {
            hits.bytes += event.encodedDataLength;
        });
    } else {
        page.on("response", response => {
            if (!response.url().startsWith(BASE)) return;
            hits.network++;
            if (response.status() === 304) hits.revalidated++;
        });
    }
    const rows = {};
    for (const [index, file] of TOUR.entries()) {
        hits.network = 0;
        hits.revalidated = 0;
        hits.bytes = 0;
        await page.goto(BASE + encodeURI(file), { waitUntil: "load", timeout: 120_000 });
        const timing = await page.evaluate(() => new Promise(done => setTimeout(() => {
            const nav = performance.getEntriesByType("navigation")[0];
            const fcp = performance.getEntriesByName("first-contentful-paint")[0];
            done({ fcp: fcp ? Math.round(fcp.startTime) : null, lcp: Math.round(window.__lcp) || null, dcl: Math.round(nav.domContentLoadedEventEnd), load: Math.round(nav.loadEventEnd || nav.loadEventStart) });
        }, 300)));
        rows[file] = { ...timing, first: index === 0, requests: hits.network, revalidated: hits.revalidated, kb: Math.round(hits.bytes / 1024) };
        await page.waitForLoadState("networkidle", { timeout: 5_000 }).catch(() => {});
        await page.waitForTimeout(1500);
    }
    await browser.close();
    return rows;
}

const server = await serve({ port: PORT, cleanUrls: true });
const result = { label: LABEL, at: new Date().toISOString(), networks: { mobile: "150 ms RTT, 9 Mbps, phone viewport", desktop: "40 ms RTT, 20 Mbps" }, note: "one tab visits every page in order with the cache on; first row is the cold entry page", runs: {} };
for (const [name, type] of [["chromium", chromium], ["webkit", webkit]]) {
    for (const net of name === "chromium" ? ["mobile", "desktop"] : ["desktop"]) {
        const all = [];
        for (let i = 0; i < RUNS; i++) all.push(await tour(type, name, net));
        const merged = {};
        for (const file of TOUR) {
            const list = all.map(run => run[file]);
            merged[file] = Object.fromEntries(Object.keys(list[0]).map(key => [key, typeof list[0][key] === "number" || list[0][key] === null ? median(list.map(row => row[key])) : list[0][key]]));
        }
        result.runs[`${name}-${net}`] = merged;
        console.log(name, net, JSON.stringify(merged));
    }
}
server.close();
mkdirSync(join(HERE, "results"), { recursive: true });
const out = join(HERE, "results", `${LABEL}.json`);
writeFileSync(out, JSON.stringify(result, null, 2));
console.log("wrote", out);
