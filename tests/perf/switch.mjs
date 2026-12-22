import { chromium, webkit } from "@playwright/test";
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { serve } from "../serve.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.SWITCH_PORT || 3212);
const BASE = `http://localhost:${PORT}/`;
const RUNS = Number(process.env.RUNS || 3);
const LABEL = process.argv[2] || "switch";
const TOUR = ["index.html", "about.html", "The team.html", "our cars.html", "Technical.html", "media.html", "sponsors.html", "Support us.html", "contact.html"];

const PROFILES = {
    mobile: { device: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 }, network: { offline: false, latency: 150, downloadThroughput: (9 * 1e6) / 8, uploadThroughput: (2 * 1e6) / 8 }, intent: "touchstart", lead: 90 },
    desktop: { device: { viewport: { width: 1440, height: 900 } }, network: { offline: false, latency: 40, downloadThroughput: (20 * 1e6) / 8, uploadThroughput: (5 * 1e6) / 8 }, intent: "pointerover", lead: 250 }
};

const median = values => {
    const sorted = values.filter(value => value != null).sort((a, b) => a - b);
    return sorted.length ? sorted[Math.floor(sorted.length / 2)] : null;
};

async function tour(type, name, profileName) {
    const profile = PROFILES[profileName];
    const browser = await type.launch();
    const context = await browser.newContext({ ...profile.device, colorScheme: "dark" });
    const page = await context.newPage();
    await page.addInitScript(() => {
        try {
            sessionStorage.setItem("hx-net", "full");
            sessionStorage.setItem("hx-intro", "1");
        } catch {}
        const stamp = () => performance.timeOrigin + performance.now();
        window.__switch = { revealed: null, lcp: null };
        new MutationObserver(() => {
            const cover = document.getElementById("page-transition");
            if (cover && !window.__switch.revealed && cover.classList.contains("is-revealed")) window.__switch.revealed = stamp();
        }).observe(document, { subtree: true, attributes: true, attributeFilter: ["class"], childList: true });
        try {
            new PerformanceObserver(list => {
                for (const entry of list.getEntries()) window.__switch.lcp = performance.timeOrigin + entry.startTime;
            }).observe({ type: "largest-contentful-paint", buffered: true });
        } catch {}
    });
    if (name === "chromium") {
        const cdp = await context.newCDPSession(page);
        await cdp.send("Network.enable");
        await cdp.send("Network.emulateNetworkConditions", profile.network);
    }
    await page.goto(BASE + encodeURI(TOUR[0]), { waitUntil: "load", timeout: 120_000 });
    const rows = {};
    for (const file of TOUR.slice(1)) {
        await page.waitForLoadState("networkidle", { timeout: 5_000 }).catch(() => {});
        await page.waitForTimeout(2500);
        const clicked = await page.evaluate(({ href, intent, lead }) => new Promise(done => {
            const link = document.createElement("a");
            link.href = href;
            link.textContent = ".";
            link.style.cssText = "position:fixed;left:0;top:0;width:4px;height:4px;opacity:0";
            document.body.append(link);
            const init = { bubbles: true, cancelable: true };
            link.dispatchEvent(intent === "touchstart" ? new Event("touchstart", init) : new PointerEvent("pointerover", init));
            setTimeout(() => {
                const at = performance.timeOrigin + performance.now();
                link.click();
                done(at);
            }, lead);
        }), { href: encodeURI(file), intent: profile.intent, lead: profile.lead });
        await page.waitForURL(url => decodeURI(url.pathname).endsWith(file.replace(/\.html$/, "")), { timeout: 60_000 });
        await page.waitForLoadState("load", { timeout: 60_000 });
        await page.waitForFunction(() => window.__switch && window.__switch.revealed, null, { timeout: 30_000 }).catch(() => {});
        await page.waitForTimeout(400);
        const marks = await page.evaluate(() => {
            const fcp = performance.getEntriesByName("first-contentful-paint")[0];
            return { origin: performance.timeOrigin, fcp: fcp ? performance.timeOrigin + fcp.startTime : null, revealed: window.__switch.revealed, lcp: window.__switch.lcp };
        });
        const since = value => (value ? Math.round(value - clicked) : null);
        rows[file] = { navStart: since(marks.origin), fcp: since(marks.fcp), revealed: since(marks.revealed), lcp: since(marks.lcp) };
    }
    await browser.close();
    return rows;
}

const server = await serve({ port: PORT, cleanUrls: true });
const result = { label: LABEL, at: new Date().toISOString(), note: "ms from the click on the previous page; the old page's cover takes 270 ms before navigation starts by design", profiles: { mobile: "150 ms RTT, 9 Mbps, touch 90 ms before click", desktop: "40 ms RTT, 20 Mbps, hover 250 ms before click" }, runs: {} };
for (const [name, type] of [["chromium", chromium], ["webkit", webkit]]) {
    for (const profileName of name === "chromium" ? ["mobile", "desktop"] : ["desktop"]) {
        const all = [];
        for (let i = 0; i < RUNS; i++) all.push(await tour(type, name, profileName));
        const merged = {};
        for (const file of TOUR.slice(1)) {
            const list = all.map(run => run[file]);
            merged[file] = Object.fromEntries(Object.keys(list[0]).map(key => [key, median(list.map(row => row[key]))]));
        }
        const keys = Object.keys(merged[TOUR[1]]);
        merged.median = Object.fromEntries(keys.map(key => [key, median(TOUR.slice(1).map(file => merged[file][key]))]));
        result.runs[`${name}-${profileName}`] = merged;
        console.log(name, profileName, JSON.stringify(merged));
    }
}
server.close();
mkdirSync(join(HERE, "results"), { recursive: true });
const out = join(HERE, "results", `${LABEL}.json`);
writeFileSync(out, JSON.stringify(result, null, 2));
console.log("wrote", out);
