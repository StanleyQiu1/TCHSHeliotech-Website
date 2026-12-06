import { BASE_URL } from "./lib.mjs";
import {
    Skip, assert, sleep, until, openPage, layout, centerStage, bootGarage, scrollY, settledScroll,
    stopGesture, picksShown, picksHidden, log, pixelDiff, stableShot, hiddenFocusable, skipState, returned, headToTop,
    expectTourStopped, waitForSettle, renderQuiet, touring, jumpTo
} from "./lib.mjs";

async function pickedAt(page) {
    const entry = (await log(page)).find(item => item.picked);
    return entry ? { y: entry.y, stage: entry.stage } : null;
}

async function visualDrift(page, from) {
    const now = await page.evaluate(() => ({ y: window.scrollY, stage: document.querySelector(".garage-stage").getBoundingClientRect().top }));
    return { scroll: now.y - from.y, stage: now.stage - from.stage, y: now.y };
}


const CLEAR_CEILING = 2500;
const HOLD_MIN = 4000;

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
        return y >= box.showTop - 2 && y <= box.showEnd + 2;
    }, { timeout: 8000, interval: 20, message: `scrollY inside #${box.showId} (${Math.round(box.showTop)}..${Math.round(box.showEnd)})` });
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
    const startBudget = timing.started > 1 ? CLEAR_CEILING + slack : slack;
    assert(timing.started <= startBudget, `tour started ${Math.round(timing.started)} ms after the pick (budget ${Math.round(startBudget)} ms at ${frame.toFixed(0)} ms/frame)`);
    assert(timing.reached - timing.started <= 1400 + slack, `lead-in took ${Math.round(timing.reached - timing.started)} ms (budget ${Math.round(1400 + slack)} ms at ${frame.toFixed(0)} ms/frame)`);
    if (frame < 34) assert(reachedIn <= 3000, `reached #${box.showId} ${reachedIn} ms after the pick at ${frame.toFixed(0)} ms/frame, limit 3000 ms`);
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
        await renderQuiet(page);
        const target = await page.evaluate(() => {
            const stage = document.querySelector(".garage-stage");
            const canvas = document.querySelector(".garage-canvas");
            const pick = document.querySelector('.garage-pick[data-car="cruiser"]');
            const rect = stage.getBoundingClientRect();
            const top = Math.max(rect.top, 0);
            const bottom = Math.min(rect.bottom, window.innerHeight);
            const move = (clientX, clientY) => stage.dispatchEvent(new PointerEvent("pointermove", { pointerType: "mouse", clientX, clientY, bubbles: true }));
            const onCanvas = (x, y) => {
                const hit = document.elementFromPoint(x, y);
                return Boolean(hit) && (hit === canvas || (stage.contains(hit) && !hit.closest(".garage-pick")));
            };
            const hits = [];
            for (let x = rect.left + rect.width * 0.03; x < rect.right; x += rect.width * 0.02) {
                for (let y = top + 4; y < bottom; y += (bottom - top) * 0.025) {
                    if (!onCanvas(x, y)) continue;
                    move(x, y);
                    if (pick.classList.contains("is-hover")) hits.push({ x, y });
                }
            }
            if (!hits.length) {
                const cx = rect.left + rect.width / 2;
                const cy = (top + bottom) / 2;
                const center = document.elementFromPoint(cx, cy);
                return { miss: `center hit ${center ? center.tagName + "." + center.className : "nothing"}, canvas ${canvas.clientWidth}x${canvas.clientHeight}, fine pointer ${matchMedia("(hover: hover) and (pointer: fine)").matches}, class ${document.querySelector("#garage").className}` };
            }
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
        assert(target && !target.miss, `no point on the stage hits the cruiser (${target && target.miss})`);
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
        const hiddenDuringDrive = await hiddenFocusable(page);
        assert(hiddenDuringDrive.length === 0, `hidden but focusable during the drive-out: ${hiddenDuringDrive.join(", ")}`);
        const { reachedIn, frame } = await expectTourStart(page);
        await sleep(300);
        const hiddenDuringTour = await hiddenFocusable(page);
        assert(hiddenDuringTour.length === 0, `hidden but focusable during the tour: ${hiddenDuringTour.join(", ")}`);
        const gesture = await stopGesture(page, size);
        const stop = await expectTourStopped(page, { gesture });
        const skip = await skipState(page);
        assert(skip && !skip.shown, "skip control still shown after the tour stopped");
        const hiddenAfter = await hiddenFocusable(page);
        assert(hiddenAfter.length === 0, `hidden but focusable after the stop: ${hiddenAfter.join(", ")}`);
        return `in the showcase after ${reachedIn} ms (${frame} ms/frame), ${gesture} stopped it at ${Math.round(stop.stoppedAt)}, settled ${Math.round(stop.drift)} px later in ${stop.ms} ms, nothing hidden is focusable`;
    });
}

async function earlyStop(browser, size) {
    return session(browser, size, {}, async page => {
        await bootGarage(page);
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
        const at = await until(() => pickedAt(page), { timeout: 2000, message: "data-picked" });
        await sleep(2000 + 200);
        const settled = await waitForSettle(page, { timeout: 2500 });
        const entries = await log(page);
        assert(entries.every(entry => !entry.touring), `tour still started after a ${gesture} during the drive-out`);
        const drift = await visualDrift(page, at);
        const allowance = gesture === "wheel" ? 160 : 12;
        const moved = Math.min(Math.abs(drift.scroll), Math.abs(drift.stage));
        assert(moved <= allowance, `page moved ${Math.round(drift.scroll)} px (stage ${Math.round(drift.stage)} px on screen) after the pick and a ${gesture}, allowed ${allowance}`);
        const box = await layout(page);
        assert(settled.y < box.showTop - box.innerHeight / 2, `page ended at ${Math.round(settled.y)}, toward the tour target ${Math.round(box.showTop)}`);
        await returned(page);
        const hidden = await hiddenFocusable(page);
        assert(hidden.length === 0, `hidden but focusable after the return: ${hidden.join(", ")}`);
        return `${gesture} 200 ms after the pick: no tour, user scroll ${Math.round(drift.scroll)} px, settled in ${settled.ms} ms, car back in its bay`;
    });
}

async function fullTour(browser, size) {
    return session(browser, size, {}, async page => {
        await bootGarage(page);
        await page.evaluate(() => {
            window.__steps = [];
            const steps = [...document.querySelector(document.querySelector('.garage-pick[data-car="classified"]').dataset.tour).querySelectorAll("[data-model-step]")];
            const sample = () => {
                const active = steps.findIndex(step => step.classList.contains("is-active"));
                const last = window.__steps.at(-1);
                if (!last || last.index !== active) window.__steps.push({ index: active, t: performance.now() });
                requestAnimationFrame(sample);
            };
            requestAnimationFrame(sample);
        });
        const clickedAt = Date.now();
        await press(page, size, "classified");
        const { box } = await expectTourStart(page);
        const target = Math.min(box.endStop, box.maxScroll);
        await until(async () => {
            const y = await scrollY(page);
            return Math.abs(y - target) < 3 && !(await page.evaluate(() => document.querySelector("#garage").classList.contains("is-touring")));
        }, { timeout: 36000, interval: 250, message: `tour to end at #fleet (${Math.round(target)})` });
        const total = (Date.now() - clickedAt) / 1000;
        const holds = await page.evaluate(() => {
            const count = document.querySelector(document.querySelector('.garage-pick[data-car="classified"]').dataset.tour).querySelectorAll("[data-model-step]").length;
            const spans = window.__steps;
            return Array.from({ length: count }, (_, index) => spans.reduce((sum, span, at) => {
                if (span.index !== index) return sum;
                const end = spans[at + 1]?.t ?? performance.now();
                return sum + (end - span.t);
            }, 0));
        });
        assert(holds.length >= 1, "no [data-model-step] articles in the showcase");
        holds.forEach((held, index) => assert(held >= HOLD_MIN, `story step ${index + 1} was active for ${Math.round(held)} ms, expected at least ${HOLD_MIN}`));
        assert(total > 20 && total < 30, `tour took ${total.toFixed(1)} s, expected about 24`);
        const settled = await settledScroll(page, 600);
        assert(settled.still, "scroll still moving after the tour ended");
        await until(async () => !(await page.evaluate(() => "picked" in document.querySelector("#garage").dataset)), { timeout: 1000, message: "garage to reset after tour" });
        return `#fleet at ${total.toFixed(1)} s, steps held ${holds.map(held => (held / 1000).toFixed(1)).join("/")} s`;
    });
}

async function scrollPast(browser, size) {
    return session(browser, size, {}, async page => {
        await bootGarage(page);
        const box = await layout(page);
        const target = Math.min(box.endStop, box.maxScroll);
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
        assert((await scrollY(page)) >= target - 2, `stopped at ${await scrollY(page)}, #fleet at ${target}`);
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
        await until(async () => (await log(page)).some(entry => entry.touring), { timeout: 6000, message: "tour to start" });
        await sleep(300);
        assert(!(await page.evaluate(() => document.querySelector("#garage").classList.contains("is-touring"))), "tour kept running after the stop gesture");
        await returned(page);
        const hidden = await hiddenFocusable(page);
        assert(hidden.length === 0, `hidden but focusable after the return: ${hidden.join(", ")}`);
        await press(page, size, "classified");
        await until(async () => (await log(page)).filter(entry => entry.picked === "classified").length > 0, { timeout: 2000, message: "second pick" });
        await page.evaluate(top => window.scrollTo({ top, behavior: "instant" }), target);
        await sleep(400);
        await centerStage(page);
        await until(async () => (await picksShown(page)) && !(await page.evaluate(() => "picked" in document.querySelector("#garage").dataset)), {
            timeout: 3000,
            message: "cars to reset after leaving and returning"
        });
        return `scrolled to #fleet in ${guard} steps, nothing picked; stopped in view drove back; reset after leaving`;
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
        assert(await page.evaluate(() => document.querySelector("#garage").classList.contains("is-touring")), "tour not running after Enter");
        const skip = await skipState(page);
        assert(skip && skip.shown && skip.focused, `skip control not shown and focused during the tour: ${JSON.stringify(skip)}`);
        for (const chord of ["a", "Shift", "Control+Alt"]) await page.keyboard.press(chord);
        await sleep(150);
        assert(await touring(page), "a key outside the stop list (a, Shift, Ctrl+Alt) stopped the tour");
        await page.keyboard.press("Escape");
        await until(async () => !(await page.evaluate(() => document.querySelector("#garage").classList.contains("is-touring"))), { timeout: 1000, message: "Escape to stop the tour" });
        const active = await page.evaluate(() => document.activeElement?.id || document.activeElement?.className || document.activeElement?.tagName);
        assert(active !== "garage-skip" && active !== "BODY", `focus stranded on ${active} after Escape`);
        return `${key} -> ${focused}, Enter -> tour (${reachedIn} ms, ${frame} ms/frame), skip focused, Escape -> focus ${active}`;
    });
}

async function reducedMotion(browser, size) {
    return session(browser, size, { reducedMotion: "reduce" }, async page => {
        await bootGarage(page);
        await press(page, size, "classified");
        const box = await layout(page, "classified");
        const jumped = await until(async () => {
            const y = await scrollY(page);
            return Math.abs(y - box.showTop) < 2 ? y : null;
        }, { timeout: 300, interval: 10, message: `instant jump to the #vehicle top (${Math.round(box.showTop)})` });
        const settled = await settledScroll(page, 1200);
        assert(settled.still && Math.abs(settled.second - box.showTop) < 2, `scroll moved after the jump: ${settled.first} -> ${settled.second}`);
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

async function skipControl(browser, size) {
    return session(browser, size, {}, async page => {
        await bootGarage(page);
        assert(!(await skipState(page)).shown, "skip control visible before any pick");
        await press(page, size, "cruiser");
        await until(async () => (await skipState(page)).shown, { timeout: 6000, interval: 20, message: "skip control to appear with the tour" });
        const skip = await skipState(page);
        assert(skip.inside && skip.position === "fixed", `skip control not fixed inside the viewport: ${JSON.stringify(skip)}`);
        assert(skip.height >= 44 && skip.width >= 44, `skip target ${Math.round(skip.width)}x${Math.round(skip.height)} below 44px`);
        assert(/Lexend Exa/.test(skip.font), `skip label font is ${skip.font}`);
        const rail = await page.evaluate(() => {
            const element = document.querySelector(`${document.querySelector('.garage-pick[data-car="cruiser"]').dataset.tour} .vehicle-bottom`);
            if (!element) return null;
            const rect = element.getBoundingClientRect();
            return { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right };
        });
        if (rail && rail.bottom > 0 && rail.top < size.height) {
            const box = await page.evaluate(() => {
                const rect = document.querySelector(".garage-skip").getBoundingClientRect();
                return { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right };
            });
            const overlap = box.bottom > rail.top && box.top < rail.bottom && box.right > rail.left && box.left < rail.right;
            assert(!overlap, `skip ${JSON.stringify(box)} covers the showcase bottom rail ${JSON.stringify(rail)}`);
        }
        await page.evaluate(() => {
            window.__skipClicks = 0;
            document.querySelector(".garage-skip").addEventListener("click", () => {
                window.__skipClicks += 1;
            });
        });
        if (size.touch) await page.touchscreen.tap(skip.x, skip.y);
        else await page.mouse.click(skip.x, skip.y);
        const stop = await expectTourStopped(page, { gesture: "skip" });
        assert(!(await skipState(page)).shown, "skip control still shown after skip");
        assert(await page.evaluate(() => window.__skipClicks) === 1, "the skip button did not receive its own click");
        const focus = await until(() => page.evaluate(() => {
            const active = document.activeElement;
            if (!active || active === document.body) return null;
            return active.id || active.dataset.car || active.className;
        }), { timeout: 3000, message: "focus to land on a showcase or a car button after skip" });
        assert(focus === "vehicle" || focus === "chassis-story" || focus === "cruiser" || focus === "classified", `focus on ${focus} after skip`);
        return `skip ${Math.round(skip.width)}x${Math.round(skip.height)} fixed, clear of the rail, own click, stopped at ${Math.round(stop.stoppedAt)}, focus ${focus}`;
    });
}

async function scrollbarTakeover(browser, size) {
    return session(browser, size, {}, async page => {
        await bootGarage(page);
        await press(page, size, "classified");
        await until(async () => page.evaluate(() => document.querySelector("#garage").classList.contains("is-touring")), { timeout: 6000, interval: 20, message: "tour to start" });
        await sleep(300);
        const frame = await page.evaluate(() => {
            const frames = window.__frames.slice(-12);
            const gaps = frames.slice(1).map((time, index) => time - frames[index]).sort((a, b) => a - b);
            return gaps.length ? gaps[Math.floor(gaps.length / 2)] : 16.7;
        });
        const at = await page.evaluate(() => {
            window.scrollBy({ top: 50, behavior: "instant" });
            return window.scrollY;
        });
        await until(async () => !(await page.evaluate(() => document.querySelector("#garage").classList.contains("is-touring"))), {
            timeout: Math.max(400, 3 * frame + 200),
            interval: 10,
            message: "a scroll the tour did not make to stop it"
        });
        const settled = await settledScroll(page, 700);
        assert(settled.still && Math.abs(settled.second - at) < 2, `page moved from ${Math.round(at)} to ${Math.round(settled.second)} after the takeover`);
        return `scrollBy(50) with no input event stopped the tour, page stayed at ${Math.round(settled.second)}`;
    });
}

async function returnToBay(browser, size, browserName) {
    return session(browser, size, {}, async page => {
        await bootGarage(page);
        await page.evaluate(() => {
            const section = document.querySelector("#garage");
            const observer = new MutationObserver(() => {
                if (!section.dataset.picked) return;
                observer.disconnect();
                setTimeout(() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown" })), 400);
            });
            observer.observe(section, { attributes: true, attributeFilter: ["data-picked"] });
        });
        await press(page, size, "cruiser");
        await until(() => picksHidden(page), { timeout: 1500, message: "car buttons to hide" });
        assert(await page.evaluate(() => [...document.querySelectorAll(".garage-pick")].every(pick => pick.inert)), "hidden car buttons are not inert");
        await returned(page);
        const at = await pickedAt(page);
        await waitForSettle(page, { timeout: 2500 });
        const drift = await visualDrift(page, at);
        assert(Math.min(Math.abs(drift.scroll), Math.abs(drift.stage)) < 12, `page moved ${Math.round(drift.scroll)} px (stage ${Math.round(drift.stage)} px on screen) after the pick and a synthetic key press`);
        const entries = await log(page);
        assert(entries.every(entry => !entry.touring), "tour ran after the key press");
        if (!size.touch) {
            let reached = null;
            for (const candidate of browserName === "webkit" ? ["Tab", "Alt+Tab"] : ["Tab"]) {
                if (reached) break;
                await page.locator("#garage .garage-head .hx-label").click();
                for (let index = 0; index < 4 && !reached; index += 1) {
                    await page.keyboard.press(candidate);
                    reached = await page.evaluate(() => document.activeElement?.closest(".garage-pick")?.dataset.car || null);
                }
            }
            assert(reached, "Tab did not reach the car buttons after they returned");
        }
        return `key press during the drive-out brought the car back; labels shown, not inert${size.touch ? "" : ", Tab reaches them"}`;
    });
}

async function fold(browser, size) {
    return session(browser, size, {}, async page => {
        await bootGarage(page);
        await headToTop(page);
        await sleep(300);
        await headToTop(page);
        await waitForSettle(page, { timeout: 2500 });
        await renderQuiet(page, { timeout: 8000 });
        const rects = await page.evaluate(() => {
            const stage = document.querySelector(".garage-stage").getBoundingClientRect();
            return {
                stage: { top: stage.top, bottom: stage.bottom },
                picks: [...document.querySelectorAll(".garage-pick")].map(pick => {
                    const rect = pick.getBoundingClientRect();
                    return { id: pick.dataset.car, top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right };
                }),
                height: window.innerHeight,
                width: window.innerWidth
            };
        });
        rects.picks.forEach(pick => {
            assert(pick.bottom <= rects.height && pick.top >= 0 && pick.left >= 0 && pick.right <= rects.width, `${pick.id} label outside the first viewport: ${JSON.stringify(pick)}`);
            assert(pick.top >= rects.stage.top && pick.bottom <= rects.stage.bottom, `${pick.id} label outside the stage`);
        });
        return `labels end at ${rects.picks.map(pick => Math.round(pick.bottom)).join("/")} px of ${rects.height}, stage ${Math.round(rects.stage.top)}-${Math.round(rects.stage.bottom)}`;
    });
}

async function contextLoss(browser, size) {
    return session(browser, size, {}, async page => {
        await bootGarage(page);
        const supported = await page.evaluate(() => {
            const canvas = document.querySelector(".garage-canvas");
            const context = canvas.getContext("webgl2") || canvas.getContext("webgl");
            window.__loseContext = context && context.getExtension("WEBGL_lose_context");
            return Boolean(window.__loseContext);
        });
        if (!supported) throw new Skip("WEBGL_lose_context not available");
        await page.evaluate(() => {
            const section = document.querySelector("#garage");
            const observer = new MutationObserver(() => {
                if (!section.dataset.picked) return;
                observer.disconnect();
                setTimeout(() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })), 300);
                setTimeout(() => window.__loseContext.loseContext(), 450);
            });
            observer.observe(section, { attributes: true, attributeFilter: ["data-picked"] });
        });
        await press(page, size, "cruiser");
        await until(async () => /is-static/.test(await page.evaluate(() => document.querySelector("#garage").className)), { timeout: 3000, message: "is-static after the context loss" });
        await returned(page, 3000);
        assert(!(await log(page)).some(entry => entry.touring), "tour ran after Escape");
        await press(page, size, "classified");
        await until(async () => (await log(page)).some(entry => entry.touring), { timeout: 4000, message: "a pick on the poster to start the tour" });
        await page.keyboard.press("Escape");
        await expectTourStopped(page, { gesture: "Escape" });
        await centerStage(page);
        await returned(page, 3000);
        await page.evaluate(() => window.__loseContext.restoreContext());
        await until(async () => /is-live/.test(await page.evaluate(() => document.querySelector("#garage").className)), { timeout: 5000, message: "is-live after the context came back" });
        const canvas = await page.evaluate(() => getComputedStyle(document.querySelector(".garage-canvas")).display);
        assert(canvas !== "none", "canvas still hidden after restore");
        return "lost mid-return: poster with usable labels; restored: is-live";
    });
}

export async function perCarShowcase(browser, size) {
    const expected = { classified: "vehicle", cruiser: "chassis-story" };
    const found = [];
    for (const [car, id] of Object.entries(expected)) {
        found.push(await session(browser, size, {}, async page => {
            await bootGarage(page);
            await press(page, size, car);
            const { box } = await expectTourStart(page);
            assert(box.showId === id, `${car} tours #${box.showId}, expected #${id}`);
            assert(box.endId === "fleet", `${car} tour ends at #${box.endId}, expected #fleet`);
            const inside = await page.evaluate(showcase => {
                const rect = document.getElementById(showcase).getBoundingClientRect();
                return rect.top <= window.innerHeight && rect.bottom >= 0;
            }, id);
            assert(inside, `#${id} not on screen while the ${car} tour runs`);
            const skip = await skipState(page);
            if (size.touch) await page.touchscreen.tap(skip.x, skip.y);
            else await page.mouse.click(skip.x, skip.y);
            await expectTourStopped(page, { gesture: "skip" });
            return `${car} in #${id}`;
        }));
    }
    return `${found.join(", ")}, both end at #fleet`;
}

async function homeHasNoGarage() {
    const base = new URL("index.html", BASE_URL).href;
    const html = await (await fetch(base)).text();
    assert(!/id=["']garage["']/.test(html), "index.html still contains #garage");
    assert(!/garage\.(css|js)/.test(html), "index.html still links garage.css or garage.js");
    return "index.html has no #garage, garage.css or garage.js";
}

async function walkthroughGate(browser, size) {
    return session(browser, size, {}, async page => {
        const shown = () => page.evaluate(() => Object.fromEntries([...document.querySelectorAll("[data-garage-walk]")].map(walk => [walk.id, getComputedStyle(walk).display !== "none"])));
        const before = await shown();
        assert(Object.keys(before).length === 4, `expected 4 gated walkthrough blocks, found ${Object.keys(before).length}`);
        assert(Object.values(before).every(value => !value), `walkthrough shown before a pick: ${JSON.stringify(before)}`);
        const gap = await page.evaluate(() => ({ px: document.querySelector("#fleet").getBoundingClientRect().top - document.querySelector("#garage").getBoundingClientRect().bottom, view: window.innerHeight }));
        assert(gap.px < gap.view * 2, `fleet sits ${Math.round(gap.px)} px below the garage with nothing picked`);
        await bootGarage(page);
        await press(page, size, "cruiser");
        const after = await shown();
        assert(after["chassis-story"] && after.cruiser && !after.vehicle && !after.classified, `cruiser pick showed ${JSON.stringify(after)}`);
        await expectTourStart(page);
        await page.keyboard.press("Escape");
        await expectTourStopped(page, { gesture: "Escape" });
        await page.evaluate(() => document.querySelector('a[href="#classified"]').click());
        const linked = await shown();
        assert(linked.vehicle && linked.classified && !linked["chassis-story"], `jump link showed ${JSON.stringify(linked)}`);
        return "hidden until a pick; a pick or a jump link shows only that car's walkthrough";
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
    { id: 9, name: "stop during drive-out", run: earlyStop },
    { id: 10, name: "skip control", run: skipControl },
    { id: 11, name: "scrollbar takeover", run: scrollbarTakeover },
    { id: 12, name: "return to bay + inert", run: returnToBay },
    { id: 13, name: "fold", run: fold },
    { id: 14, name: "context loss", run: contextLoss },
    { id: 15, name: "per-car showcase", run: perCarShowcase },
    { id: 16, name: "home has no garage", run: homeHasNoGarage },
    { id: 17, name: "walkthrough gate", run: walkthroughGate }
];
