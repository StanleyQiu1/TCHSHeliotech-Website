import {
    Skip, assert, sleep, until, openPage, layout, centerStage, bootGarage, scrollY, settledScroll,
    stopGesture, picksShown, picksHidden, log, pixelDiff, stableShot
} from "./lib.mjs";

async function session(browser, size, options, body) {
    const { context, page, errors } = await openPage(browser, size, options);
    try {
        const detail = await body(page);
        assert(errors.length === 0, `garage errors: ${errors.join(" | ")}`);
        return detail;
    } finally {
        await context.close();
    }
}

async function press(page, size, id) {
    const pick = page.locator(`.garage-pick[data-car="${id}"]`);
    if (size.touch) await pick.tap();
    else await pick.click();
}

async function expectTourStart(page) {
    const box = await layout(page);
    await until(async () => {
        const y = await scrollY(page);
        return y >= box.vehicleTop - 2 && y <= box.vehicleEnd + 2;
    }, { timeout: 8000, interval: 20, message: `scrollY inside #vehicle (${Math.round(box.vehicleTop)}..${Math.round(box.vehicleEnd)})` });
    const timing = await page.evaluate(() => {
        const now = performance.now();
        const entries = window.__garageLog;
        const picked = entries.find(entry => entry.picked)?.t ?? now;
        const touring = entries.find(entry => entry.touring)?.t ?? picked;
        const frames = window.__frames.filter(time => time >= picked && time <= now);
        const gaps = frames.slice(1).map((time, index) => time - frames[index]).sort((a, b) => a - b);
        return { reached: now - picked, started: touring - picked, frame: gaps.length ? gaps[Math.floor(gaps.length / 2)] : 16.7 };
    });
    const frame = Math.max(16.7, timing.frame);
    const slack = 3 * frame + 60;
    const reachedIn = Math.round(timing.reached);
    const startBudget = timing.started > 1 ? 650 + slack : slack;
    assert(timing.started <= startBudget, `tour started ${Math.round(timing.started)} ms after the pick (budget ${Math.round(startBudget)} ms at ${frame.toFixed(0)} ms/frame)`);
    assert(timing.reached - timing.started <= 1400 + slack, `lead-in took ${Math.round(timing.reached - timing.started)} ms (budget ${Math.round(1400 + slack)} ms at ${frame.toFixed(0)} ms/frame)`);
    if (frame < 34) assert(reachedIn <= 3000, `reached #vehicle ${reachedIn} ms after the pick at ${frame.toFixed(0)} ms/frame, limit 3000 ms`);
    return { box, reachedIn, frame: Math.round(frame) };
}

async function boot(browser, size) {
    return session(browser, size, {}, async page => {
        const box = await layout(page);
        await page.evaluate(top => window.scrollTo({ top, behavior: "instant" }), Math.max(0, box.garageTop - box.innerHeight - 500));
        const near = await until(async () => {
            const className = await page.evaluate(() => document.querySelector("#garage").className);
            return /is-loading|is-live|is-static/.test(className) ? className : null;
        }, { timeout: 5000, message: "boot to start while the garage is 500px below the fold" });
        const className = await bootGarage(page);
        const canvas = await page.evaluate(() => {
            const element = document.querySelector(".garage-canvas");
            const rect = element.getBoundingClientRect();
            return { width: element.width, height: element.height, cssWidth: rect.width, cssHeight: rect.height, opacity: getComputedStyle(element).opacity };
        });
        assert(canvas.width > 0 && canvas.height > 0 && canvas.cssWidth > 0 && canvas.cssHeight > 0, `canvas size ${JSON.stringify(canvas)}`);
        await until(async () => Number(await page.evaluate(() => getComputedStyle(document.querySelector(".garage-canvas")).opacity)) > 0.99, { timeout: 2000, message: "canvas to fade in" });
        await picksShown(page).then(shown => assert(shown, "car buttons not visible after boot"));
        return `${near.split(" ").pop()} before view, ${className}, canvas ${canvas.width}x${canvas.height}`;
    });
}

async function hover(browser, size) {
    if (size.touch) throw new Skip("touch device has no hover");
    return session(browser, size, {}, async page => {
        await bootGarage(page);
        await sleep(400);
        const target = await page.evaluate(() => {
            const stage = document.querySelector(".garage-stage");
            const canvas = document.querySelector(".garage-canvas");
            const pick = document.querySelector('.garage-pick[data-car="cruiser"]');
            const rect = stage.getBoundingClientRect();
            const top = Math.max(rect.top, 0);
            const bottom = Math.min(rect.bottom, window.innerHeight);
            const move = (clientX, clientY) => stage.dispatchEvent(new PointerEvent("pointermove", { pointerType: "mouse", clientX, clientY, bubbles: true }));
            const onCanvas = (x, y) => document.elementFromPoint(x, y) === canvas;
            const hits = [];
            for (let x = rect.left + rect.width * 0.03; x < rect.right; x += rect.width * 0.02) {
                for (let y = top + 4; y < bottom; y += (bottom - top) * 0.025) {
                    if (!onCanvas(x, y)) continue;
                    move(x, y);
                    if (pick.classList.contains("is-hover")) hits.push({ x, y });
                }
            }
            if (!hits.length) return null;
            const cx = hits.reduce((sum, hit) => sum + hit.x, 0) / hits.length;
            const cy = hits.reduce((sum, hit) => sum + hit.y, 0) / hits.length;
            const car = hits.reduce((best, hit) => (Math.hypot(hit.x - cx, hit.y - cy) < Math.hypot(best.x - cx, best.y - cy) ? hit : best));
            let empty = null;
            for (let y = top + 4; y < bottom && !empty; y += (bottom - top) * 0.025) {
                if (!onCanvas(car.x, y)) continue;
                move(car.x, y);
                if (!document.querySelector(".garage-pick.is-hover")) empty = { x: car.x, y };
            }
            move(car.x, empty ? empty.y : top + 4);
            const xs = hits.map(hit => hit.x);
            const ys = hits.map(hit => hit.y);
            const pad = rect.width * 0.03;
            const left = Math.max(0, Math.min(...xs) - pad);
            const upper = Math.max(0, Math.min(...ys) - pad);
            return {
                car,
                empty,
                clip: { x: left, y: upper, width: Math.min(window.innerWidth, Math.max(...xs) + pad) - left, height: Math.min(window.innerHeight, Math.max(...ys) + pad) - upper }
            };
        });
        assert(target, "no point on the stage hits the cruiser");
        assert(target.empty, "no empty point above or below the cruiser");
        const { car, empty, clip } = target;
        await page.mouse.move(empty.x, empty.y);
        const hovered = () => page.evaluate(() => [...document.querySelectorAll(".garage-pick.is-hover")].map(pick => pick.dataset.car));
        assert((await hovered()).length === 0, "a car is marked hovered while the pointer is on empty space");
        const before = await stableShot(page, clip);
        await page.evaluate(() => {
            window.__hover = { move: 0, mark: 0 };
            const pick = document.querySelector('.garage-pick[data-car="cruiser"]');
            window.addEventListener("pointermove", () => {
                if (!window.__hover.move) window.__hover.move = performance.now();
            }, { capture: true, once: true });
            const observer = new MutationObserver(() => {
                if (pick.classList.contains("is-hover") && !window.__hover.mark) {
                    window.__hover.mark = performance.now();
                    observer.disconnect();
                }
            });
            observer.observe(pick, { attributes: true, attributeFilter: ["class"] });
        });
        await page.mouse.move(car.x, car.y);
        await until(() => page.evaluate(() => window.__hover.mark > 0), { timeout: 1000, interval: 20, message: "real pointer to mark the cruiser hovered" });
        const latency = await page.evaluate(() => window.__hover.mark - window.__hover.move);
        assert(latency !== null, "no pointer position over the cruiser marked it hovered");
        assert(latency <= 150, `hover marked after ${latency.toFixed(1)} ms (limit 150)`);
        assert((await hovered()).join() === "cruiser", `hovered set is ${(await hovered()).join()}`);
        const after = await stableShot(page, clip);
        const changed = await pixelDiff(page, before, after);
        assert(changed > 0.01, `only ${(changed * 100).toFixed(2)}% of car pixels changed on hover`);
        await page.mouse.move(empty.x, empty.y);
        await until(async () => (await hovered()).length === 0, { timeout: 150, interval: 10, message: "hover to clear within 150 ms" });
        const back = await stableShot(page, clip);
        const restored = await pixelDiff(page, before, back);
        assert(restored < changed / 2, `car did not settle back (${(restored * 100).toFixed(2)}% still differs)`);
        return `hover in ${latency.toFixed(1)} ms, ${(changed * 100).toFixed(1)}% px changed, cleared`;
    });
}

async function clickTour(browser, size) {
    return session(browser, size, {}, async page => {
        await bootGarage(page);
        await press(page, size, "cruiser");
        assert(await page.evaluate(() => document.querySelector("#garage").dataset.picked) === "cruiser", "data-picked not set to cruiser");
        await until(() => picksHidden(page), { timeout: 1000, message: "car buttons to hide" });
        const { reachedIn, frame } = await expectTourStart(page);
        await sleep(300);
        const gesture = await stopGesture(page, size);
        await sleep(500);
        const settled = await settledScroll(page, 900);
        assert(settled.still, `scroll kept moving after ${gesture}: ${settled.first} -> ${settled.second}`);
        const touring = await page.evaluate(() => document.querySelector("#garage").classList.contains("is-touring"));
        assert(!touring, "is-touring still set after the tour was stopped");
        return `in #vehicle after ${reachedIn} ms (${frame} ms/frame), ${gesture} stopped it at ${Math.round(settled.second)}`;
    });
}

async function earlyStop(browser, size) {
    return session(browser, size, {}, async page => {
        await bootGarage(page);
        const start = await scrollY(page);
        const gesture = size.touch ? "touchstart" : "wheel";
        await page.evaluate(type => {
            const section = document.querySelector("#garage");
            const observer = new MutationObserver(() => {
                if (!section.dataset.picked) return;
                observer.disconnect();
                setTimeout(() => window.dispatchEvent(type === "wheel" ? new WheelEvent("wheel", { deltaY: 40 }) : new Event("touchstart")), 200);
            });
            observer.observe(section, { attributes: true, attributeFilter: ["data-picked"] });
        }, gesture);
        await press(page, size, "classified");
        await sleep(2000);
        const settled = await settledScroll(page, 600);
        const entries = await log(page);
        assert(entries.every(entry => !entry.touring), `tour still started after a ${gesture} during the drive-out`);
        assert(settled.still && Math.abs(settled.second - start) < 2, `page moved from ${start} to ${settled.second} after the ${gesture}`);
        return `${gesture} 200 ms after the pick kept the page at ${Math.round(settled.second)}`;
    });
}

async function fullTour(browser, size) {
    return session(browser, size, {}, async page => {
        await bootGarage(page);
        const clickedAt = Date.now();
        await press(page, size, "classified");
        const { box } = await expectTourStart(page);
        const target = Math.min(box.systemsStop, box.maxScroll);
        const samples = [];
        await until(async () => {
            const y = await scrollY(page);
            samples.push({ t: Date.now() - clickedAt, y });
            return Math.abs(y - target) < 3 && !(await page.evaluate(() => document.querySelector("#garage").classList.contains("is-touring")));
        }, { timeout: 26000, interval: 250, message: `tour to end at #systems (${Math.round(target)})` });
        const total = (Date.now() - clickedAt) / 1000;
        const mid = samples.filter(sample => sample.y > box.vehicleTop + 50 && sample.y < box.vehicleEnd - 50);
        assert(mid.length > 4, "too few samples inside #vehicle to judge the rate");
        const rate = (mid.at(-1).y - mid[0].y) / ((mid.at(-1).t - mid[0].t) / 1000);
        const expected = (box.vehicleEnd - box.vehicleTop) / 16;
        assert(Math.abs(rate - expected) / expected < 0.15, `showcase rate ${rate.toFixed(0)} px/s, expected ~${expected.toFixed(0)}`);
        assert(total > 17 && total < 23, `tour took ${total.toFixed(1)} s, expected ~19.25`);
        const settled = await settledScroll(page, 600);
        assert(settled.still, "scroll still moving after the tour ended");
        await until(async () => !(await page.evaluate(() => "picked" in document.querySelector("#garage").dataset)), { timeout: 1000, message: "garage to reset after tour" });
        return `#systems at ${total.toFixed(1)} s, showcase ${rate.toFixed(0)}/${expected.toFixed(0)} px/s`;
    });
}

async function scrollPast(browser, size) {
    return session(browser, size, {}, async page => {
        await bootGarage(page);
        const box = await layout(page);
        const target = Math.min(box.systemsStop, box.maxScroll);
        const stepSize = Math.round(box.innerHeight * 0.8);
        let guard = 0;
        while ((await scrollY(page)) < target - 1 && guard++ < 200) {
            const before = await scrollY(page);
            const step = Math.min(stepSize, target - before);
            if (size.touch) await page.evaluate(dy => window.scrollBy({ top: dy, behavior: "instant" }), step);
            else {
                await page.mouse.move(size.width / 2, size.height / 2);
                await page.mouse.wheel(0, step);
            }
            await until(async () => (await scrollY(page)) > before, { timeout: 2000, interval: 20, message: `page to scroll past ${Math.round(before)}` });
        }
        assert((await scrollY(page)) >= target - 2, `stopped at ${await scrollY(page)}, #systems at ${target}`);
        const entries = await log(page);
        assert(entries.every(entry => !entry.picked && !entry.touring), "a car was picked or a tour ran without a click");
        await centerStage(page);
        await until(() => picksShown(page), { timeout: 1500, message: "car buttons visible after scrolling back" });
        await page.evaluate(touch => {
            const section = document.querySelector("#garage");
            const observer = new MutationObserver(() => {
                if (!section.classList.contains("is-touring")) return;
                observer.disconnect();
                window.dispatchEvent(touch ? new Event("touchstart") : new WheelEvent("wheel", { deltaY: 40 }));
            });
            observer.observe(section, { attributes: true, attributeFilter: ["class"] });
        }, size.touch);
        await press(page, size, "cruiser");
        await until(async () => (await log(page)).some(entry => entry.touring), { timeout: 3000, message: "tour to start" });
        await sleep(300);
        assert(!(await page.evaluate(() => document.querySelector("#garage").classList.contains("is-touring"))), "tour kept running after the stop gesture");
        assert(await page.evaluate(() => document.querySelector("#garage").dataset.picked) === "cruiser", "pick lost before scrolling away");
        await page.evaluate(top => window.scrollTo({ top, behavior: "instant" }), target);
        await sleep(400);
        await centerStage(page);
        await until(async () => (await picksShown(page)) && !(await page.evaluate(() => "picked" in document.querySelector("#garage").dataset)), {
            timeout: 1500,
            message: "cars to reset after leaving and returning"
        });
        return `scrolled to #systems in ${guard} steps, nothing picked; picked+stopped car reset on return`;
    });
}

async function keyboard(browser, size, browserName) {
    return session(browser, size, {}, async page => {
        await bootGarage(page);
        const head = page.locator("#garage .garage-head .hx-label");
        if (size.touch) await head.tap();
        else await head.click();
        let focused = null;
        let key = null;
        for (const candidate of browserName === "webkit" ? ["Tab", "Alt+Tab"] : ["Tab"]) {
            for (let index = 0; index < 4 && !focused; index += 1) {
                await page.keyboard.press(candidate);
                focused = await page.evaluate(() => document.activeElement?.closest(".garage-pick")?.dataset.car || null);
            }
            if (focused) {
                key = candidate;
                break;
            }
            if (size.touch) await head.tap();
            else await head.click();
        }
        assert(focused, "Tab did not reach a car button");
        assert(await page.evaluate(id => document.querySelector(`.garage-pick[data-car="${id}"]`).classList.contains("is-hover"), focused), "focused car button not highlighted");
        await page.keyboard.press("Enter");
        assert(await page.evaluate(() => document.querySelector("#garage").dataset.picked) === focused, "Enter did not pick the focused car");
        const { reachedIn, frame } = await expectTourStart(page);
        const active = await page.evaluate(() => document.activeElement?.id || document.activeElement?.tagName);
        assert(active === "vehicle", `focus is on ${active}, expected #vehicle`);
        assert(await page.evaluate(() => document.querySelector("#garage").classList.contains("is-touring")), "tour not running after Enter");
        return `${key} -> ${focused}, Enter -> tour (${reachedIn} ms, ${frame} ms/frame), focus #vehicle`;
    });
}

async function reducedMotion(browser, size) {
    return session(browser, size, { reducedMotion: "reduce" }, async page => {
        await bootGarage(page);
        const box = await layout(page);
        await press(page, size, "classified");
        const jumped = await until(async () => {
            const y = await scrollY(page);
            return Math.abs(y - box.vehicleTop) < 2 ? y : null;
        }, { timeout: 300, interval: 10, message: `instant jump to #vehicle top (${Math.round(box.vehicleTop)})` });
        const settled = await settledScroll(page, 1200);
        assert(settled.still && Math.abs(settled.second - box.vehicleTop) < 2, `scroll moved after the jump: ${settled.first} -> ${settled.second}`);
        const entries = await log(page);
        assert(entries.some(entry => entry.picked === "classified"), "data-picked never set");
        assert(entries.every(entry => !entry.touring), "a tour ran under reduced motion");
        const active = await page.evaluate(() => document.activeElement?.id);
        assert(active === "vehicle", `focus is on ${active}, expected #vehicle`);
        return `jumped to ${Math.round(jumped)} (#vehicle top), no tour, focus #vehicle`;
    });
}

async function noWebGL(browser, size) {
    return session(browser, size, { webgl: false }, async page => {
        await bootGarage(page, /is-static/);
        const readPoster = () => page.evaluate(() => {
            const image = document.querySelector(".garage-poster img");
            const rect = image.getBoundingClientRect();
            return { src: image.currentSrc, loaded: image.complete && image.naturalWidth > 0, width: rect.width, height: rect.height, visibility: getComputedStyle(image).visibility };
        });
        const poster = await until(async () => {
            const state = await readPoster();
            return state.loaded ? state : null;
        }, { timeout: 5000, message: "poster image to load" }).catch(readPoster);
        assert(await page.evaluate(() => getComputedStyle(document.querySelector(".garage-canvas")).display) === "none", "canvas still displayed");
        assert(await picksShown(page), "car buttons hidden without WebGL");
        await press(page, size, "cruiser");
        const { reachedIn, frame } = await expectTourStart(page);
        assert(poster.loaded, `poster image did not load: ${poster.src}`);
        assert(poster.width > 0 && poster.height > 0 && poster.visibility === "visible", `poster not visible ${JSON.stringify(poster)}`);
        return `is-static, poster ${poster.src.split("/").pop()}, tour in ${reachedIn} ms (${frame} ms/frame)`;
    });
}

export const CASES = [
    { id: 1, name: "boot", run: boot },
    { id: 2, name: "hover", run: hover },
    { id: 3, name: "click tour + stop", run: clickTour },
    { id: 4, name: "full tour", run: fullTour },
    { id: 5, name: "scroll past + reset", run: scrollPast },
    { id: 6, name: "keyboard", run: keyboard },
    { id: 7, name: "reduced motion", run: reducedMotion },
    { id: 8, name: "no WebGL", run: noWebGL },
    { id: 9, name: "stop during drive-out", run: earlyStop }
];
