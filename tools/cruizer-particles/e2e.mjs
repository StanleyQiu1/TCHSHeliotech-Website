import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { BASE_YAW, LABEL_GAP, LAYOUTS, buildTimeline, marksOf, sceneOf, stateAt } from "../../js/cruizer-choreo.js";

const require = createRequire(process.env.PW_FROM || import.meta.url);
const pw = require("playwright");

const BASE = process.env.BASE || "http://127.0.0.1:8123/index.html";
const OUT = process.env.OUT || "/tmp/cruizer-e2e";
mkdirSync(OUT, { recursive: true });

const VIEWPORTS = [
    { name: "desktop-1440x900", width: 1440, height: 900 },
    { name: "phone-390x844", width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
    { name: "desktop-1920x1080", width: 1920, height: 1080 },
    { name: "tablet-768x1024", width: 768, height: 1024, isMobile: true, hasTouch: true },
    { name: "phone-375x667", width: 375, height: 667, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }
];

const DATA = [
    { year: "2026", division: "Cruizer Division", place: "First place" },
    { year: "2025", division: "Cruizer Division", place: "First place" },
    { year: "2025", division: "Classic Division", place: "Second place" },
    { year: "2024", division: "Classic Division", place: "Second place" }
];
const TL = buildTimeline([1, 1, 2, 2]);
const MARKS = marksOf(TL);
const quarter = (() => {
    let lo = TL.segments.find(s => s.type === "turn").start;
    let hi = MARKS.firstSpin;
    for (let i = 0; i < 40; i++) {
        const mid = (lo + hi) / 2;
        if (stateAt(TL, mid).yaw < BASE_YAW + Math.PI / 2) lo = mid;
        else hi = mid;
    }
    return lo;
})();

const STOPS = [
    { key: "1-first-2026-rest", p: MARKS.start, label: 0, step: 0, tone: "gold", rest: true },
    { key: "2-first-mid-rotation-text-changing", p: MARKS.firstSpin, swap: 0, step: 0, tone: "gold" },
    { key: "3-first-2025-still-first", p: MARKS.firstHold, label: 1, step: 0, tone: "gold", rest: true },
    { key: "4-flight-gold-to-silver", p: MARKS.flight, tone: "both" },
    { key: "5-second-2025-landed", p: MARKS.landed, label: 2, step: 1, tone: "silver", rest: true },
    { key: "6-second-mid-rotation-text-changing", p: MARKS.secondSpin, swap: 2, step: 1, tone: "silver" },
    { key: "7-second-2024-still-second", p: MARKS.lastHold, label: 3, step: 1, tone: "silver", rest: true }
];

const failures = [];
const notes = [];
const check = (ok, message) => {
    if (!ok) failures.push(message);
    else notes.push(`ok  ${message}`);
};

const NOISE = /GPU stall|GL Driver|Performance, GL_|DevTools|favicon|Download the|font-size-adjust/i;

async function open(browser, vp, { url = BASE, reduced = false, block = false, noGL = false } = {}) {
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
    if (noGL) await page.addInitScript(() => {
        const real = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
            return /webgl/.test(type) ? null : real.call(this, type, ...rest);
        };
    });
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

const modeOf = page => page.evaluate(() => {
    const s = document.querySelector(".rs-stage");
    return s ? `${s.dataset.mode}:${s.dataset.reason || ""}` : "none";
});

async function layoutOf(page) {
    return page.evaluate(() => {
        const sec = document.querySelector("#results");
        return { top: sec.getBoundingClientRect().top + scrollY, height: sec.offsetHeight, vh: innerHeight };
    });
}

async function goTo(page, lay, p, settle = 900) {
    await page.evaluate(([t, h, vh, q]) => scrollTo(0, t + (h - vh) * q), [lay.top, lay.height, lay.vh, p]);
    await page.waitForTimeout(settle);
}

async function domOf(page) {
    return page.evaluate(() => {
        const rect = el => {
            const b = el.getBoundingClientRect();
            return { left: b.left, top: b.top, right: b.right, bottom: b.bottom };
        };
        const rows = [...document.querySelectorAll(".rs-row")].map(row => {
            const parts = [...row.children].map(rect);
            const part = selector => {
                const node = row.querySelector(selector);
                return { on: Number(getComputedStyle(node).opacity) * Number(getComputedStyle(row).opacity), box: rect(node), pane: rect(node.parentElement) };
            };
            const fields = { division: part(".rs-div"), year: part(".rs-year"), place: part(".rs-place") };
            return {
                fields,
                on: Math.min(...Object.values(fields).map(f => f.on)),
                year: row.querySelector(".rs-year").getAttribute("aria-label"),
                division: row.querySelector(".rs-div").textContent,
                place: row.querySelector(".rs-place").textContent,
                box: {
                    left: Math.min(...parts.map(p => p.left)),
                    top: Math.min(...parts.map(p => p.top)),
                    right: Math.max(...parts.map(p => p.right)),
                    bottom: Math.max(...parts.map(p => p.bottom))
                }
            };
        });
        const tops = [...document.querySelectorAll(".rs-step-top")].map(rect);
        const faces = [...document.querySelectorAll(".rs-step-face")].map(rect);
        const stage = document.querySelector(".rs-stage");
        return { rows, tops, faces, layout: stage.dataset.layout, list: rect(document.querySelector(".rs-list")), stick: rect(document.querySelector(".rs-stick")) };
    });
}

async function carBox(page, browser, vp) {
    const withCar = await page.screenshot({ animations: "disabled" });
    await page.addStyleTag({ content: ".rs-car{visibility:hidden!important}" }).then(h => h.evaluate(el => (el.id = "cz-hide")));
    const without = await page.screenshot({ animations: "disabled" });
    await page.evaluate(() => document.getElementById("cz-hide").remove());
    const probe = await browser.newPage();
    const box = await probe.evaluate(async ([a, b, w]) => {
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
        let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1, count = 0, gold = 0, silver = 0;
        for (let y = 0; y < A.h; y++) for (let x = 0; x < A.w; x++) {
            const i = (y * A.w + x) * 4;
            const d = Math.abs(A.data[i] - B.data[i]) + Math.abs(A.data[i + 1] - B.data[i + 1]) + Math.abs(A.data[i + 2] - B.data[i + 2]);
            if (d <= 24) continue;
            count++;
            if (x < x0) x0 = x;
            if (x > x1) x1 = x;
            if (y < y0) y0 = y;
            if (y > y1) y1 = y;
            if (d < 90) continue;
            const r = A.data[i];
            const bl = A.data[i + 2];
            if (Math.max(r, bl) < 170) continue;
            if (bl >= r * 0.9) silver++;
            else if (r > bl * 1.3) gold++;
        }
        return count < 40 ? null : { left: x0 / sx, top: y0 / sx, right: (x1 + 1) / sx, bottom: (y1 + 1) / sx, count, gold, silver };
    }, [withCar.toString("base64"), without.toString("base64"), vp.width]);
    await probe.close();
    return { box, withCar };
}

const round = box => [box.left, box.top, box.right, box.bottom].map(Math.round).join(",");

const FIELD_KEYS = ["division", "year", "place"];

function checkLabels(tag, vp, dom, index) {
    for (const key of FIELD_KEYS) {
        const shown = dom.rows.map((row, i) => (row.fields[key].on > 0.01 ? i : -1)).filter(i => i >= 0);
        check(shown.length === 1 && shown[0] === index && dom.rows[index].fields[key].on > 0.99, `${tag}: only label ${index + 1} shows its ${key} (shown ${shown.join("/")})`);
    }
    const row = dom.rows[index];
    const want = DATA[index];
    check(row.year === want.year && row.division === want.division && row.place === want.place, `${tag}: label reads ${row.year} / ${row.division} / ${row.place}`);
    if (vp) {
        for (const key of FIELD_KEYS) {
            const { box, pane } = row.fields[key];
            const off = (box.left + box.right) / 2 - vp.width / 2;
            check(Math.abs(off) < 2, `${tag}: ${key} is centred (off by ${off.toFixed(1)}px)`);
            check(box.top >= pane.top - 1 && box.bottom <= pane.bottom + 1 && box.left >= 0 && box.right <= vp.width, `${tag}: ${key} sits fully inside its window`);
        }
        check(FIELD_KEYS.every(k => row.fields[k].box.top >= dom.list.top - 1 && row.fields[k].box.bottom <= dom.list.bottom + 1), `${tag}: label inside the list`);
    }
}

function checkSwap(tag, dom, from) {
    let rolled = 0;
    for (const key of FIELD_KEYS) {
        const out = dom.rows[from].fields[key];
        const next = dom.rows[from + 1].fields[key];
        const others = dom.rows.filter((_, i) => i !== from && i !== from + 1).map(r => r.fields[key]);
        check(others.every(f => f.on === 0), `${tag}: no other ${key} shows during the swap`);
        if (DATA[from][key] === DATA[from + 1][key]) {
            const lit = [out, next].filter(f => f.on === 1);
            check(lit.length === 1 && out.on + next.on === 1, `${tag}: the unchanged ${key} holds still (${out.on} and ${next.on})`);
            check(lit.length === 1 && Math.abs(lit[0].box.top - lit[0].pane.top - (lit[0].pane.bottom - lit[0].box.bottom)) < 1, `${tag}: the unchanged ${key} has not moved`);
            continue;
        }
        rolled++;
        check(out.on < 0.5 && next.on > 0.2 && next.on < 0.9 && !(out.on > 0.5 && next.on > 0.5), `${tag}: the new ${key} is part way in and the old one has mostly gone while the car moves (${out.on.toFixed(2)} and ${next.on.toFixed(2)})`);
        check(out.box.bottom <= next.box.top + 1 && out.box.top < out.pane.top && next.box.bottom > next.pane.bottom, `${tag}: old ${key} rises out as the new one rises in`);
    }
    check(rolled >= 1, `${tag}: at least one line of the label is rolling`);
}

function checkScene(tag, vp, dom, box, stop, labelBottom) {
    const limit = labelBottom + LABEL_GAP;
    for (const [i, top] of dom.tops.entries()) check(top.top >= limit - 0.5, `${tag}: step ${i + 1} is ${Math.round(top.top - labelBottom)}px under the label`);
    const all = [...dom.tops, ...dom.faces];
    const inside = all.every(r => r.left >= 0 && r.right <= vp.width + 0.5 && r.bottom <= vp.height + 0.5 && r.top >= 0);
    check(dom.tops.length === 3 && inside, `${tag}: all three steps inside the viewport`);
    const [t1, t2, t3] = dom.tops;
    check(t1.top < t2.top && t2.top < t3.top, `${tag}: first step tallest, second lower, third lowest`);
    const centre = (t1.left + t1.right) / 2;
    check(Math.abs(centre - vp.width / 2) < 1, `${tag}: first step centred in the viewport (off by ${(centre - vp.width / 2).toFixed(1)}px)`);
    if (dom.layout === "wide") check(t2.right <= t1.left + 0.5 && t3.left >= t1.right - 0.5, `${tag}: second step left of first, third step right of first`);
    else check(t2.left < t3.left && t2.top > t1.top && t3.top > t1.top, `${tag}: second step front left, third step front right`);
    if (!box) return;
    check(box.top >= limit - 1, `${tag}: particles ${Math.round(box.top - labelBottom)}px under the label (24 needed)`);
    check(box.left >= -1 && box.right <= vp.width + 1 && box.bottom <= vp.height + 1, `${tag}: car inside the viewport box ${round(box)}`);
    if (stop.step === undefined) return;
    const top = dom.tops[stop.step];
    const face = dom.faces[stop.step];
    const scale = (t1.right - t1.left) / LAYOUTS[dom.layout].steps[0].width;
    const seat = centre + sceneOf(dom.layout).seats[stop.step][0] * scale;
    const cx = (box.left + box.right) / 2;
    if (stop.rest) {
        check(Math.abs(cx - seat) < scale * 0.5, `${tag}: car centred on its seat on step ${stop.step + 1} (off by ${Math.round(cx - seat)}px)`);
        check(box.bottom >= top.top && box.bottom <= face.top + scale * 0.35, `${tag}: wheels on the top face of step ${stop.step + 1} (bottom ${Math.round(box.bottom)}, face ${Math.round(top.top)} to ${Math.round(face.top)})`);
        check(box.top < top.top - scale, `${tag}: car body stands above step ${stop.step + 1}`);
    } else {
        check(box.left >= seat - scale * 3.4 && box.right <= seat + scale * 3.4, `${tag}: turning car stays over step ${stop.step + 1}`);
    }
}

function checkTone(tag, box, tone) {
    if (!box) return;
    const total = box.gold + box.silver || 1;
    const gold = box.gold / total;
    if (tone === "gold") check(gold > 0.85, `${tag}: car is gold (${Math.round(gold * 100)}% gold)`);
    if (tone === "silver") check(gold < 0.15, `${tag}: car is silver (${Math.round(gold * 100)}% gold)`);
    if (tone === "both") check(gold > 0.12 && gold < 0.88, `${tag}: stream is part gold, part silver (${Math.round(gold * 100)}% gold)`);
}

async function similarity(browser, a, b) {
    const probe = await browser.newPage();
    const r = await probe.evaluate(async ([x, y]) => {
        const load = s => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.src = "data:image/png;base64," + s; });
        const BLOCK = 32;
        const blocks = async s => {
            const img = await load(s);
            const c = document.createElement("canvas");
            c.width = img.width;
            c.height = img.height;
            const g = c.getContext("2d");
            g.drawImage(img, 0, 0);
            const data = g.getImageData(0, 0, img.width, img.height).data;
            const cols = Math.ceil(img.width / BLOCK);
            const rows = Math.ceil(img.height / BLOCK);
            const sum = new Float64Array(cols * rows * 3);
            const count = new Float64Array(cols * rows);
            for (let py = 0; py < img.height; py++) for (let px = 0; px < img.width; px++) {
                const cell = Math.floor(py / BLOCK) * cols + Math.floor(px / BLOCK);
                const i = (py * img.width + px) * 4;
                sum[cell * 3] += data[i];
                sum[cell * 3 + 1] += data[i + 1];
                sum[cell * 3 + 2] += data[i + 2];
                count[cell]++;
            }
            return { sum, count };
        };
        const A = await blocks(x);
        const B = await blocks(y);
        let worst = 0;
        for (let cell = 0; cell < A.count.length; cell++) for (let k = 0; k < 3; k++) {
            worst = Math.max(worst, Math.abs(A.sum[cell * 3 + k] - B.sum[cell * 3 + k]) / A.count[cell]);
        }
        return worst;
    }, [a.toString("base64"), b.toString("base64")]);
    await probe.close();
    return r;
}

async function walk(name, browser, vp, page, tag, want) {
    const lay = await layoutOf(page);
    const widths = {};
    for (const stop of STOPS) {
        await goTo(page, lay, stop.p);
        const dom = await domOf(page);
        const labelBottom = dom.list.bottom;
        const { box, withCar } = await carBox(page, browser, vp);
        writeFileSync(`${OUT}/${name}-${vp.name}${want === "live" ? "" : "-" + want}-${stop.key}.png`, withCar);
        const at = `${tag} ${stop.key}`;
        check(!!box, `${at}: car visible`);
        if (stop.label !== undefined) checkLabels(at, vp, dom, stop.label);
        if (stop.swap !== undefined) checkSwap(at, dom, stop.swap);
        checkScene(at, vp, dom, box, stop, labelBottom);
        if (want === "live" || stop.tone !== "both") checkTone(at, box, stop.tone);
        if (box) widths[stop.key] = box.right - box.left;
        if (stop === STOPS[0]) notes.push(`info ${tag} layout ${dom.layout}, car ${Math.round(box ? box.right - box.left : 0)}px wide`);
    }
    return { lay, widths };
}

async function mainRun(name, launcher) {
    const browser = await launcher.launch(name === "chromium" ? { args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] } : {});
    const wanted = process.env.VP ? VIEWPORTS.filter(v => v.name.includes(process.env.VP)) : VIEWPORTS;
    for (const vp of wanted) {
        const tag = `${name}/${vp.name}`;
        const { ctx, page, errors } = await open(browser, vp);
        await page.waitForTimeout(4500);
        const mode = await modeOf(page);
        check(mode.startsWith("live"), `${tag} mounts live (got ${mode})`);
        const idleFrom = await page.evaluate(() => performance.now());
        await page.waitForTimeout(3000);
        const idleLong = await page.evaluate(from => (window.__long || []).filter(t => t.at > from + 150), idleFrom);
        check(idleLong.length === 0, `${tag} no long tasks while idle after mount ${JSON.stringify(idleLong)}`);
        const { lay, widths } = await walk(name, browser, vp, page, tag, "live");

        await goTo(page, lay, quarter, 1600);
        const side = await carBox(page, browser, vp);
        const rest = widths["3-first-2025-still-first"];
        check(side.box && rest && side.box.right - side.box.left < rest * 0.82, `${tag} a quarter turn shows the car end on (${Math.round(side.box ? side.box.right - side.box.left : 0)}px against ${Math.round(rest || 0)}px at rest)`);
        const half = widths["2-first-mid-rotation-text-changing"];
        check(half && rest && Math.abs(half - rest) < rest * 0.12, `${tag} half turn is as wide as the resting car (${Math.round(half || 0)}px, ${Math.round(rest || 0)}px)`);

        const frames = {};
        for (const pass of ["down", "up"]) {
            for (const key of pass === "down" ? ["flight", "landed"] : ["landed", "flight"]) {
                await goTo(page, lay, MARKS[key]);
                frames[`${pass}-${key}`] = key === "flight" ? (await carBox(page, browser, vp)).box : await page.screenshot({ animations: "disabled", clip: { x: 0, y: 96, width: vp.width, height: vp.height - 96 } });
            }
            if (pass === "down") {
                await goTo(page, lay, 1);
                await goTo(page, lay, 0);
                await goTo(page, lay, 1);
            }
        }
        if (process.env.DEBUG) for (const k of ["down-landed", "up-landed"]) writeFileSync(`${OUT}/debug-${name}-${vp.name}-${k}.png`, frames[k]);
        const diff = await similarity(browser, frames["down-landed"], frames["up-landed"]);
        check(diff < 12, `${tag} reverse scrub lands on the same frame (worst 32px block differs by ${diff.toFixed(1)} of 255)`);
        const a = frames["down-flight"];
        const b = frames["up-flight"];
        const drift = a && b ? Math.max(Math.abs(a.left - b.left), Math.abs(a.right - b.right), Math.abs(a.top - b.top), Math.abs(a.bottom - b.bottom)) : 1e9;
        check(drift < vp.width * 0.04, `${tag} reverse scrub puts the stream in the same place (edges differ by ${Math.round(drift)}px)`);
        await goTo(page, lay, 0);
        const first = await domOf(page);
        checkLabels(`${tag} back at the top`, vp, first, 0);
        check(errors.length === 0, `${tag} no console errors ${errors.slice(0, 3).join(" | ")}`);
        const long = await page.evaluate(() => window.__long);
        notes.push(`info ${tag} long tasks over the whole run (software GL while scrubbing): ${JSON.stringify(long)}`);
        await ctx.close();
    }
    if (!process.env.VP || process.env.FALLBACKS) for (const vp of VIEWPORTS.slice(0, 2)) {
        const tag = `${name}/${vp.name}`;
        const lite = await open(browser, vp, { url: BASE + "?net=lite" });
        await lite.page.waitForTimeout(3500);
        const lm = await modeOf(lite.page);
        check(lm === "poster:lite", `${tag} lite shows the poster (got ${lm})`);
        await walk(name, browser, vp, lite.page, `${tag} lite`, "lite");
        check(lite.errors.length === 0, `${tag} lite no console errors ${lite.errors.join("|")}`);
        await lite.ctx.close();

        const still = await open(browser, vp, { reduced: true });
        await still.page.waitForTimeout(2500);
        const sm = await modeOf(still.page);
        check(sm === "static:reduced-motion", `${tag} reduced motion is static (got ${sm})`);
        await still.page.evaluate(() => document.querySelector(".rs").scrollIntoView());
        await still.page.waitForTimeout(600);
        const dom = await domOf(still.page);
        check(dom.rows.every(r => r.on === 1), `${tag} reduced motion shows all four labels`);
        dom.rows.forEach((row, i) => check(row.year === DATA[i].year && row.division === DATA[i].division && row.place === DATA[i].place, `${tag} reduced label ${i + 1}: ${row.year} / ${row.division} / ${row.place}`));
        const labelBottom = Math.max(...dom.rows.map(r => r.box.bottom));
        check(dom.tops.length === 3 && dom.tops.every(t => t.top >= labelBottom + LABEL_GAP), `${tag} reduced podium has three steps under the labels`);
        const clash = dom.rows.some((r, i) => dom.rows.some((o, j) => j > i && r.box.left < o.box.right && r.box.right > o.box.left && r.box.top < o.box.bottom && r.box.bottom > o.box.top));
        check(!clash, `${tag} reduced labels do not overlap each other`);
        check(dom.rows.every(r => r.box.left >= 0 && r.box.right <= vp.width), `${tag} reduced labels stay inside the page`);
        const sticky = await still.page.evaluate(() => getComputedStyle(document.querySelector(".rs-stick")).position);
        check(sticky !== "sticky", `${tag} reduced motion does not pin the section`);
        const shot = await still.page.locator("#results").screenshot();
        writeFileSync(`${OUT}/${name}-${vp.name}-reduced-motion.png`, shot);
        check(still.errors.length === 0, `${tag} reduced no console errors ${still.errors.join("|")}`);
        await still.ctx.close();
    }
    if (!process.env.VP || process.env.FALLBACKS) {
        const vp = VIEWPORTS[0];
        const blocked = await open(browser, vp, { block: true });
        await blocked.page.waitForTimeout(5000);
        const bm = await modeOf(blocked.page);
        check(bm === "poster:load-failed", `${name} blocked 3d library falls back to the poster (got ${bm})`);
        const lay = await layoutOf(blocked.page);
        await goTo(blocked.page, lay, MARKS.lastHold);
        checkLabels(`${name} blocked 3d library`, vp, await domOf(blocked.page), 3);
        await blocked.ctx.close();

        const flat = await open(browser, vp, { noGL: true });
        await flat.page.waitForTimeout(4500);
        const fm = await modeOf(flat.page);
        check(fm === "poster:no-webgl", `${name} no WebGL falls back to the poster (got ${fm})`);
        const flatLay = await layoutOf(flat.page);
        await goTo(flat.page, flatLay, MARKS.firstHold);
        const dom = await domOf(flat.page);
        checkLabels(`${name} no WebGL`, vp, dom, 1);
        const { box, withCar } = await carBox(flat.page, browser, vp);
        writeFileSync(`${OUT}/${name}-${vp.name}-no-webgl-3-first-2025.png`, withCar);
        check(!!box, `${name} no WebGL: poster car visible`);
        check(flat.errors.length === 0, `${name} no WebGL no console errors ${flat.errors.join("|")}`);
        await flat.ctx.close();
    }
    await browser.close();
}

const only = process.argv[2];
for (const [name, launcher] of [["chromium", pw.chromium], ["webkit", pw.webkit]]) {
    if (only && only !== name) continue;
    try {
        await mainRun(name, launcher);
    } catch (error) {
        failures.push(`${name} crashed: ${error.stack}`);
    }
}
console.log(notes.join("\n"));
console.log(failures.length ? "\nFAILURES\n" + failures.join("\n") : "\nALL CHECKS PASSED");
process.exit(failures.length ? 1 : 0);
