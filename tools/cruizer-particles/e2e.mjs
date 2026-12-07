import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(process.env.PW_FROM || import.meta.url);
const pw = require("playwright");

const BASE = process.env.BASE || "http://127.0.0.1:8123/index.html";
const OUT = process.env.OUT || "/tmp/cruizer-e2e";
mkdirSync(OUT, { recursive: true });

const VIEWPORTS = [
    { name: "desktop", width: 1440, height: 900 },
    { name: "phone", width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }
];
const STOPS = [
    { key: "row1-gold", p: 0 },
    { key: "row2-gold", p: 1 / 3 },
    { key: "mid-gold-to-silver", p: 0.5 },
    { key: "row3-silver", p: 2 / 3 },
    { key: "row4-silver", p: 1 }
];

const failures = [];
const notes = [];
const check = (ok, message) => {
    if (!ok) failures.push(message);
    else notes.push(`ok  ${message}`);
};

const NOISE = /GPU stall|GL Driver|Performance, GL_|DevTools|favicon|Download the|font-size-adjust/i;

async function open(browser, vp, { url = BASE, reduced = false, block = false } = {}) {
    const ctx = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        deviceScaleFactor: vp.deviceScaleFactor || 1,
        isMobile: vp.isMobile,
        hasTouch: vp.hasTouch,
        reducedMotion: reduced ? "reduce" : "no-preference"
    });
    const page = await ctx.newPage();
    const errors = [];
    page.on("console", m => {
        if (m.type() === "error" && !NOISE.test(m.text())) errors.push(m.text());
    });
    page.on("pageerror", e => errors.push("pageerror: " + e.message));
    if (block) await page.route(/jsdelivr|cruizer-scene/, route => route.abort());
    await page.addInitScript(() => {
        window.__long = [];
        try {
            new PerformanceObserver(list => {
                for (const e of list.getEntries()) window.__long.push({ at: Math.round(e.startTime), d: Math.round(e.duration) });
            }).observe({ type: "longtask", buffered: true });
        } catch (error) {
            window.__long = null;
        }
    });
    await page.goto(url, { waitUntil: "load" });
    return { ctx, page, errors };
}

async function layoutOf(page) {
    return page.evaluate(() => {
        const sec = document.querySelector("#results");
        return { top: sec.getBoundingClientRect().top + scrollY, height: sec.offsetHeight, vh: innerHeight };
    });
}

async function goTo(page, lay, p, settle = 1000) {
    await page.evaluate(([t, h, vh, q]) => scrollTo(0, t + (h - vh) * q), [lay.top, lay.height, lay.vh, p]);
    await page.waitForTimeout(settle);
}

async function textRects(page) {
    return page.evaluate(() => {
        const out = [];
        for (const row of document.querySelectorAll(".rs-row")) {
            const e = Number(row.dataset.e);
            for (const sel of [".rs-year", ".rs-meta", ".rs-desc", ".rs-tile"]) {
                const el = row.querySelector(sel);
                if (!el) continue;
                if (sel === ".rs-desc" && e < 0.5) continue;
                const b = el.getBoundingClientRect();
                const cs = getComputedStyle(el);
                if (!b.width || !b.height || cs.display === "none") continue;
                out.push({ sel, left: b.left, top: b.top, right: b.right, bottom: b.bottom, e });
            }
        }
        return out;
    });
}

async function carBox(page, browser, vp) {
    const withCar = await page.screenshot({ animations: "disabled" });
    await page.addStyleTag({ content: ".rs-car{visibility:hidden!important}" }).then(h => h.evaluate(el => (el.id = "cz-hide")));
    const without = await page.screenshot({ animations: "disabled" });
    await page.evaluate(() => document.getElementById("cz-hide").remove());
    const probe = await browser.newPage();
    const box = await probe.evaluate(async ([a, b, w, h]) => {
        const load = src => new Promise(res => {
            const img = new Image();
            img.onload = () => res(img);
            img.src = "data:image/png;base64," + src;
        });
        const read = async src => {
            const img = await load(src);
            const c = document.createElement("canvas");
            c.width = img.width;
            c.height = img.height;
            const g = c.getContext("2d");
            g.drawImage(img, 0, 0);
            return { data: g.getImageData(0, 0, img.width, img.height).data, w: img.width, h: img.height };
        };
        const A = await read(a);
        const B = await read(b);
        const sx = A.w / w;
        let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1, count = 0;
        for (let y = 0; y < A.h; y++) for (let x = 0; x < A.w; x++) {
            const i = (y * A.w + x) * 4;
            const d = Math.abs(A.data[i] - B.data[i]) + Math.abs(A.data[i + 1] - B.data[i + 1]) + Math.abs(A.data[i + 2] - B.data[i + 2]);
            if (d > 24) {
                count++;
                if (x < x0) x0 = x;
                if (x > x1) x1 = x;
                if (y < y0) y0 = y;
                if (y > y1) y1 = y;
            }
        }
        return count < 40 ? null : { left: x0 / sx, top: y0 / sx, right: (x1 + 1) / sx, bottom: (y1 + 1) / sx, count };
    }, [withCar.toString("base64"), without.toString("base64"), vp.width, vp.height]);
    await probe.close();
    return { box, withCar };
}

const overlaps = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

async function mainRun(name, launcher) {
    const browser = await launcher.launch(name === "chromium" ? { args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] } : {});
    for (const vp of VIEWPORTS) {
        const tag = `${name}/${vp.name}`;
        const { ctx, page, errors } = await open(browser, vp);
        await page.waitForTimeout(4500);
        const mode = await page.evaluate(() => {
            const c = document.querySelector(".rs-car");
            return c ? `${c.dataset.mode}:${c.dataset.reason || ""}` : "none";
        });
        check(mode.startsWith("live"), `${tag} mounts live (got ${mode})`);
        const idleFrom = await page.evaluate(() => performance.now());
        await page.waitForTimeout(3000);
        const idleLong = await page.evaluate(from => (window.__long || []).filter(t => t.at > from + 150), idleFrom);
        check(idleLong.length === 0, `${tag} no long tasks while idle after mount ${JSON.stringify(idleLong)}`);
        const lay = await layoutOf(page);
        const shots = {};
        for (const stop of STOPS) {
            await goTo(page, lay, stop.p);
            const { box, withCar } = await carBox(page, browser, vp);
            writeFileSync(`${OUT}/${name}-${vp.name}-${stop.key}.png`, withCar);
            shots[stop.key] = withCar;
            const rest = !stop.key.startsWith("mid");
            check(!!box, `${tag} ${stop.key}: car visible`);
            if (box && rest) {
                const texts = await textRects(page);
                const hit = texts.filter(t => overlaps(box, t));
                check(hit.length === 0, `${tag} ${stop.key}: car clear of text (${hit.map(h => h.sel).join(",") || "none"}) box ${Math.round(box.left)},${Math.round(box.top)},${Math.round(box.right)},${Math.round(box.bottom)}`);
                const inside = box.left >= -2 && box.top >= 0 && box.right <= vp.width + 2 && box.bottom <= vp.height + 2;
                check(inside, `${tag} ${stop.key}: car inside viewport`);
            }
        }
        await goTo(page, lay, 0.5);
        const again = await page.screenshot({ animations: "disabled" });
        await goTo(page, lay, 1);
        await goTo(page, lay, 0.5);
        const back = await page.screenshot({ animations: "disabled" });
        const similarity = await (async () => {
            const probe = await browser.newPage();
            const r = await probe.evaluate(async ([a, b]) => {
                const load = s => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.src = "data:image/png;base64," + s; });
                const px = async s => {
                    const img = await load(s);
                    const c = document.createElement("canvas");
                    c.width = 96;
                    c.height = 64;
                    const g = c.getContext("2d");
                    g.drawImage(img, 0, 0, 96, 64);
                    return g.getImageData(0, 0, 96, 64).data;
                };
                const A = await px(a);
                const B = await px(b);
                let diff = 0;
                for (let i = 0; i < A.length; i++) diff += Math.abs(A[i] - B[i]);
                return diff / A.length;
            }, [again.toString("base64"), back.toString("base64")]);
            await probe.close();
            return r;
        })();
        check(similarity < 4, `${tag} reverse scrub lands on the same frame (mean diff ${similarity.toFixed(2)})`);
        check(errors.length === 0, `${tag} no console errors ${errors.slice(0, 3).join(" | ")}`);
        const long = await page.evaluate(() => window.__long);
        notes.push(`info ${tag} long tasks over the whole run (software GL while scrubbing): ${JSON.stringify(long)}`);
        await ctx.close();
    }
    {
        const vp = VIEWPORTS[0];
        const lite = await open(browser, vp, { url: BASE + "?net=lite" });
        await lite.page.waitForTimeout(4000);
        const mode = await lite.page.evaluate(() => document.querySelector(".rs-car").dataset.mode);
        check(mode === "poster", `${name} lite shows the poster (got ${mode})`);
        const lay = await layoutOf(lite.page);
        await goTo(lite.page, lay, 0);
        writeFileSync(`${OUT}/${name}-lite-row1.png`, await lite.page.screenshot());
        await goTo(lite.page, lay, 1);
        writeFileSync(`${OUT}/${name}-lite-row4.png`, await lite.page.screenshot());
        check(lite.errors.length === 0, `${name} lite no console errors ${lite.errors.join("|")}`);
        await lite.ctx.close();

        const blocked = await open(browser, vp, { block: true });
        await blocked.page.waitForTimeout(5000);
        const bm = await blocked.page.evaluate(() => document.querySelector(".rs-car").dataset.mode);
        check(bm === "poster", `${name} blocked three falls back to the poster (got ${bm})`);
        const rowsOk = await blocked.page.evaluate(() => document.querySelectorAll(".rs-row .rs-place").length === 4);
        check(rowsOk, `${name} text rows intact when the car fails`);
        await blocked.ctx.close();

        const still = await open(browser, vp, { reduced: true });
        await still.page.waitForTimeout(2500);
        const sm = await still.page.evaluate(() => document.querySelector(".rs-car").dataset.mode);
        check(sm === "static", `${name} reduced motion shows the final static state (got ${sm})`);
        await still.page.evaluate(() => document.querySelector(".rs").scrollIntoView());
        await still.page.waitForTimeout(600);
        writeFileSync(`${OUT}/${name}-reduced.png`, await still.page.screenshot({ fullPage: false }));
        await still.ctx.close();
    }
    await browser.close();
}

const only = process.argv[2];
for (const [name, launcher] of [["chromium", pw.chromium], ["webkit", pw.webkit]]) {
    if (only && only !== name) continue;
    try {
        await mainRun(name, launcher);
    } catch (error) {
        failures.push(`${name} crashed: ${error.message}`);
    }
}
console.log(notes.join("\n"));
console.log(failures.length ? "\nFAILURES\n" + failures.join("\n") : "\nALL CHECKS PASSED");
process.exit(failures.length ? 1 : 0);
