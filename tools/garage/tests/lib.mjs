export const BASE_URL = process.env.GARAGE_URL || "http://localhost:3000/our%20cars.html";

export class Skip extends Error {}

export function assert(condition, message) {
    if (!condition) throw new Error(message);
}

export const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

export async function until(check, { timeout = 5000, interval = 50, message = "condition" } = {}) {
    const start = Date.now();
    let last;
    while (Date.now() - start < timeout) {
        last = await check();
        if (last) return last;
        await sleep(interval);
    }
    throw new Error(`timed out after ${timeout} ms waiting for ${message}`);
}

const GARAGE_FILE = /garage/i;

export function watchErrors(page) {
    const errors = [];
    const ownedBy = (...parts) => parts.some(part => part && GARAGE_FILE.test(part));
    page.on("console", message => {
        if (message.type() !== "error") return;
        const url = message.location()?.url || "";
        if (ownedBy(url, message.text())) errors.push(`console: ${message.text()} (${url})`);
    });
    page.on("pageerror", error => {
        if (ownedBy(error.stack, error.message)) errors.push(`pageerror: ${error.message}`);
    });
    page.on("response", response => {
        if (response.status() >= 400 && ownedBy(response.url())) errors.push(`http ${response.status()}: ${response.url()}`);
    });
    page.on("requestfailed", request => {
        if (ownedBy(request.url())) errors.push(`request failed: ${request.url()} ${request.failure()?.errorText || ""}`);
    });
    return errors;
}

export function recorder() {
    window.__garageLog = [];
    window.__lastFrame = 0;
    window.__frames = [];
    window.__garageDraw = 0;
    window.__garageDraws = 0;
    for (const type of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) {
        if (!type) continue;
        for (const name of ["drawArrays", "drawElements", "drawArraysInstanced", "drawElementsInstanced", "drawRangeElements"]) {
            const original = type.prototype[name];
            if (typeof original !== "function") continue;
            type.prototype[name] = function (...args) {
                const canvas = this.canvas;
                if (canvas && canvas.classList && canvas.classList.contains("garage-canvas")) {
                    window.__garageDraw = performance.now();
                    window.__garageDraws += 1;
                }
                return original.apply(this, args);
            };
        }
    }
    const request = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = callback => request(time => {
        window.__lastFrame = performance.now();
        if (window.__frames.at(-1) !== time) {
            window.__frames.push(time);
            if (window.__frames.length > 4000) window.__frames.splice(0, 2000);
        }
        callback(time);
    });
    const start = () => {
        const section = document.querySelector("#garage");
        if (!section) return;
        const log = () => window.__garageLog.push({
            t: performance.now(),
            picked: section.dataset.picked || null,
            touring: section.classList.contains("is-touring"),
            y: window.scrollY,
            stage: section.querySelector(".garage-stage")?.getBoundingClientRect().top ?? 0,
            className: section.className
        });
        new MutationObserver(log).observe(section, { attributes: true, attributeFilter: ["class", "data-picked"] });
        log();
    };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
    else start();
}

export function disableWebGL() {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
        if (/webgl/i.test(type)) return null;
        return original.call(this, type, ...rest);
    };
}

export async function openPage(browser, size, { reducedMotion = "no-preference", webgl = true } = {}) {
    const context = await browser.newContext({ ...size.context, reducedMotion });
    await context.addInitScript(recorder);
    if (!webgl) await context.addInitScript(disableWebGL);
    const page = await context.newPage();
    const errors = watchErrors(page);
    await page.goto(BASE_URL, { waitUntil: "load" });
    await page.waitForFunction(() => {
        const overlay = document.querySelector("#page-transition");
        if (!overlay) return true;
        const style = getComputedStyle(overlay);
        return style.display === "none" || style.pointerEvents === "none";
    }, null, { timeout: 8000 });
    return { context, page, errors };
}

export async function layout(page, car) {
    return page.evaluate(id => {
        const top = element => element.getBoundingClientRect().top + window.scrollY;
        const picked = id || document.querySelector("#garage").dataset.picked || "classified";
        const pick = document.querySelector(`.garage-pick[data-car="${picked}"]`);
        const showcase = document.querySelector(pick.dataset.tour);
        const finish = document.querySelector(pick.dataset.tourEnd);
        const header = document.querySelector(".site-header")?.offsetHeight || 0;
        const stage = document.querySelector(".garage-stage");
        return {
            garageTop: top(document.querySelector("#garage")),
            stageTop: top(stage),
            stageHeight: stage.offsetHeight,
            showId: showcase.id,
            endId: finish.id,
            showTop: top(showcase),
            showEnd: top(showcase) + showcase.offsetHeight - window.innerHeight,
            endStop: top(finish) - header,
            maxScroll: document.documentElement.scrollHeight - window.innerHeight,
            innerHeight: window.innerHeight
        };
    }, car);
}

export async function jumpTo(page, top) {
    await page.evaluate(y => {
        const lenis = window.HX && window.HX.lenis;
        if (lenis) lenis.scrollTo(y, { immediate: true, force: true });
        else window.scrollTo(0, y);
    }, top);
}

export async function centerStage(page) {
    const top = await page.evaluate(() => {
        const stage = document.querySelector(".garage-stage");
        const rect = stage.getBoundingClientRect();
        const offset = Math.max(0, (window.innerHeight - rect.height) / 2);
        return rect.top + window.scrollY - offset;
    });
    await jumpTo(page, top);
}

export async function bootGarage(page, state = /is-live/) {
    await centerStage(page);
    const className = await until(async () => {
        const value = await page.evaluate(() => document.querySelector("#garage").className);
        return /is-live|is-static/.test(value) ? value : null;
    }, { timeout: 30000, message: "#garage to become is-live or is-static" });
    assert(state.test(className), `#garage class is "${className}", expected ${state}`);
    await centerStage(page);
    return className;
}

export const scrollY = page => page.evaluate(() => window.scrollY);

export async function waitForSettle(page, { quiet = 300, timeout = 2500 } = {}) {
    const start = Date.now();
    let previous = await scrollY(page);
    let stillSince = Date.now();
    while (Date.now() - start < timeout) {
        await sleep(50);
        const current = await scrollY(page);
        if (Math.abs(current - previous) >= 1) {
            previous = current;
            stillSince = Date.now();
        } else if (Date.now() - stillSince >= quiet) return { y: current, ms: Date.now() - start };
    }
    throw new Error(`page still moving ${timeout} ms after the stop (at ${Math.round(previous)})`);
}

export async function touring(page) {
    return page.evaluate(() => document.querySelector("#garage").classList.contains("is-touring"));
}

export async function expectTourStopped(page, { gesture = "none", budget = 1500 } = {}) {
    const stoppedAt = await until(async () => ((await touring(page)) ? null : { y: await scrollY(page) }), {
        timeout: budget,
        interval: 20,
        message: `is-touring to clear after the ${gesture}`
    });
    const settled = await waitForSettle(page, { timeout: budget + 1000 });
    const allowance = gesture === "wheel" ? 160 : 12;
    const drift = settled.y - stoppedAt.y;
    if (Math.abs(drift) > allowance) throw new Error(`page moved ${Math.round(drift)} px after the tour stopped on ${gesture} (allowed ${allowance} for the user's own input)`);
    assert(!(await touring(page)), "tour restarted after the stop");
    return { stoppedAt: stoppedAt.y, settled: settled.y, drift, ms: settled.ms };
}

export async function renderQuiet(page, { quiet = 300, timeout = 8000 } = {}) {
    await until(() => page.evaluate(quiet => {
        const last = window.__garageDraw || 0;
        return performance.now() - last > quiet;
    }, quiet), { timeout, interval: 50, message: `the garage to stop rendering for ${quiet} ms` });
}

export async function settledScroll(page, gap = 700) {
    const first = await scrollY(page);
    await sleep(gap);
    const second = await scrollY(page);
    return { first, second, still: Math.abs(second - first) < 1 };
}

export async function stopGesture(page, size) {
    if (size.touch) {
        const point = await page.evaluate(() => {
            const candidates = [[20, 0.5], [window.innerWidth - 20, 0.5], [20, 0.3], [window.innerWidth / 2, 0.15]];
            for (const [x, fy] of candidates) {
                const y = window.innerHeight * fy;
                const hit = document.elementFromPoint(x, y);
                if (hit && !hit.closest("a, button, input, select, textarea, summary, [onclick]")) return { x, y };
            }
            return { x: 4, y: window.innerHeight / 2 };
        });
        await page.touchscreen.tap(point.x, point.y);
        return "touch";
    }
    await page.mouse.move(size.width / 2, size.height / 2);
    await page.mouse.wheel(0, 40);
    return "wheel";
}

export async function pickVisible(page, id) {
    return page.evaluate(car => {
        const pick = document.querySelector(`.garage-pick[data-car="${car}"]`);
        const style = getComputedStyle(pick);
        const rect = pick.getBoundingClientRect();
        return {
            opacity: Number(style.opacity),
            events: style.pointerEvents,
            gone: pick.classList.contains("is-gone"),
            width: rect.width,
            height: rect.height
        };
    }, id);
}

export async function picksShown(page) {
    const all = await Promise.all(["cruiser", "classified"].map(id => pickVisible(page, id)));
    return all.every(pick => pick.opacity > 0.95 && pick.events !== "none" && !pick.gone && pick.width > 0);
}

export async function picksHidden(page) {
    const all = await Promise.all(["cruiser", "classified"].map(id => pickVisible(page, id)));
    return all.every(pick => pick.opacity < 0.05 && pick.events === "none");
}

export const log = page => page.evaluate(() => window.__garageLog || []);

export async function pixelDiff(page, before, after) {
    return page.evaluate(async ([a, b]) => {
        const decode = async base64 => {
            const bytes = Uint8Array.from(atob(base64), char => char.charCodeAt(0));
            const bitmap = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
            const canvas = document.createElement("canvas");
            canvas.width = bitmap.width;
            canvas.height = bitmap.height;
            const context = canvas.getContext("2d");
            context.drawImage(bitmap, 0, 0);
            return context.getImageData(0, 0, bitmap.width, bitmap.height).data;
        };
        const [one, two] = await Promise.all([decode(a), decode(b)]);
        if (one.length !== two.length) return 1;
        let changed = 0;
        for (let index = 0; index < one.length; index += 4) {
            const delta = Math.abs(one[index] - two[index]) + Math.abs(one[index + 1] - two[index + 1]) + Math.abs(one[index + 2] - two[index + 2]);
            if (delta > 24) changed += 1;
        }
        return changed / (one.length / 4);
    }, [before.toString("base64"), after.toString("base64")]);
}

export async function stableShot(page, clip, { quiet = 300, timeout = 8000 } = {}) {
    await renderQuiet(page, { quiet, timeout });
    return page.screenshot({ clip });
}

export async function hiddenFocusable(page) {
    return page.evaluate(() => {
        const selector = "button, a[href], input, select, textarea, [tabindex]";
        return [...document.querySelector("#garage").querySelectorAll(selector)].filter(element => {
            if (element.closest("[inert]") || element.disabled || element.tabIndex < 0) return false;
            if (element.classList.contains("garage-skip") && element.closest("#garage").classList.contains("is-touring")) return false;
            let node = element;
            let hidden = false;
            while (node && node !== document.body) {
                const style = getComputedStyle(node);
                if (Number(style.opacity) < 0.05 || style.visibility === "hidden" || style.display === "none") hidden = true;
                node = node.parentElement;
            }
            return hidden;
        }).map(element => element.className || element.tagName);
    });
}

export async function skipState(page) {
    return page.evaluate(() => {
        const skip = document.querySelector(".garage-skip");
        if (!skip) return null;
        const style = getComputedStyle(skip);
        const rect = skip.getBoundingClientRect();
        return {
            shown: style.visibility === "visible" && Number(style.opacity) > 0.5 && !skip.inert,
            inside: rect.top >= 0 && rect.bottom <= window.innerHeight && rect.left >= 0 && rect.right <= window.innerWidth,
            height: rect.height,
            width: rect.width,
            font: style.fontFamily,
            position: style.position,
            focused: document.activeElement === skip,
            x: rect.left + rect.width / 2,
            y: rect.top + rect.height / 2
        };
    });
}

export async function returned(page, timeout = 8000) {
    await until(async () => {
        const state = await page.evaluate(() => ({
            picked: "picked" in document.querySelector("#garage").dataset,
            inert: [...document.querySelectorAll(".garage-pick")].some(pick => pick.inert)
        }));
        return !state.picked && !state.inert && (await picksShown(page));
    }, { timeout, interval: 50, message: "car to drive back into its bay and the labels to return" });
}

export async function headToTop(page) {
    return page.evaluate(() => {
        const header = document.querySelector(".site-header")?.offsetHeight || 0;
        const head = document.querySelector(".garage-head");
        const top = head.getBoundingClientRect().top + window.scrollY - header;
        const lenis = window.HX && window.HX.lenis;
        if (lenis) lenis.scrollTo(top, { immediate: true, force: true });
        else window.scrollTo(0, top);
        return header;
    });
}
