import {
    buildTimeline, fieldStyle, heldOf, labelAt, numeralsAt, pickFit, podiumBox, poolSize, posterRect, presenceAt, stateAt, stepRects
} from "./cruizer-choreo.js?v=8";
import { pickStage } from "./cruizer-stage.js?v=5";

const section = document.querySelector(".rs");
const stick = section && section.querySelector(".rs-stick");
const list = section && section.querySelector(".rs-list");
const rows = section ? [...section.querySelectorAll(".rs-row")] : [];

const MODEL_URL = new URL("../models/cruizer-points.bin?v=2", import.meta.url);
const CLASSIC_URL = new URL("../models/classic-points.bin?v=5", import.meta.url);
const SCENE_URL = "./cruizer-scene.js?v=13";
const LIBRARY_BYTES = 742000;
const MODEL_BYTES = 1260000;
const LIBRARY_LIMIT = 10000;
const MODEL_LIMIT = 12000;
const IDLE_FRAME = 1000 / 30;
const SVG = "http://www.w3.org/2000/svg";
const DIGITS = { 1: 445, 2: 935, 3: 911 };
const FIELDS = [".rs-div", ".rs-year", ".rs-place"];

if (section && stick && list && rows.length) boot();

function el(tag, className, parent) {
    const node = document.createElement(tag);
    node.className = className;
    if (parent) parent.append(node);
    return node;
}

function glyph(digit, parent) {
    const svg = document.createElementNS(SVG, "svg");
    svg.setAttribute("class", "hx-glyph");
    svg.setAttribute("viewBox", `0 -700 ${DIGITS[digit]} 720`);
    svg.setAttribute("focusable", "false");
    const use = document.createElementNS(SVG, "use");
    use.setAttribute("href", `#hx-digit-${digit}`);
    svg.append(use);
    parent.append(svg);
}

function boot() {
    const net = window.HXNet || null;
    const { gsap, ScrollTrigger } = window;
    const root = document.documentElement;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const still = reduced || !gsap || !ScrollTrigger;
    const timeline = buildTimeline(rows.map(row => Number(row.dataset.place) || 1));

    const stage = el("div", "rs-stage");
    stage.setAttribute("aria-hidden", "true");
    const stepsHost = el("div", "rs-steps", stage);
    const steps = [1, 2, 3].map(place => {
        const top = el("i", "rs-step-top", stepsHost);
        const face = el("i", "rs-step-face", stepsHost);
        const band = el("span", "rs-step-num", face);
        top.dataset.place = face.dataset.place = String(place);
        glyph(place, band);
        return { top, face, band };
    });
    const car = el("div", "rs-car", stage);
    const canvas = el("canvas", "rs-canvas", car);
    const posters = el("div", "rs-posters", car);
    const poster = el("div", "rs-poster", posters);
    const second = still ? el("div", "rs-poster", posters) : null;
    stick.append(stage);

    let mode = "";
    let scene = null;
    let stopMonitor = null;
    let visible = false;
    let fit = null;
    let fit3 = null;
    let progress = 0;
    let frame = 0;
    let lastFrame = 0;
    let start = 0;
    let fallen = false;
    let loading = null;
    const seen = [-1, -1, -1];
    const fields = still ? [] : FIELDS.map(selector => {
        const nodes = rows.map(row => row.querySelector(selector));
        if (nodes.some(node => !node)) return [];
        const held = heldOf(nodes.map(node => (node.getAttribute("aria-label") || node.textContent).trim()));
        return nodes.map((node, i) => {
            const pane = el("div", "rs-win");
            node.replaceWith(pane);
            pane.append(node);
            return { node, held: held[i], shown: "" };
        });
    });

    const setMode = (next, reason) => {
        mode = next;
        stage.dataset.mode = next;
        stage.dataset.reason = reason || "";
    };

    const box = (node, rect) => {
        node.style.transform = `translate3d(${rect.x.toFixed(1)}px, ${rect.y.toFixed(1)}px, 0)`;
        node.style.width = rect.width.toFixed(1) + "px";
        node.style.height = rect.height.toFixed(1) + "px";
    };

    const putPoster = (node, state) => {
        const rect = posterRect(fit, state);
        node.style.width = rect.width.toFixed(1) + "px";
        node.style.transform = `translate3d(${rect.x.toFixed(1)}px, ${rect.y.toFixed(1)}px, 0)`;
        node.style.opacity = rect.alpha.toFixed(3);
        node.style.setProperty("--silver", rect.silver.toFixed(3));
    };

    const layout = () => {
        const width = stage.clientWidth;
        const height = stage.clientHeight;
        if (!width || !height) return;
        const gutter = parseFloat(getComputedStyle(list).paddingLeft) || 20;
        const labelBottom = list.getBoundingClientRect().bottom - stage.getBoundingClientRect().top;
        const area = still
            ? { x0: gutter, x1: width - gutter, y0: 0, y1: height - 8 }
            : podiumBox({ width, height }, labelBottom, gutter, parseFloat(getComputedStyle(stick).paddingBottom) || 16);
        fit = pickFit(area);
        fit3 = pickStage(area, { width, height });
        stage.dataset.layout = fit.name;
        stepRects(fit).forEach((rect, i) => {
            box(steps[i].top, rect.top);
            box(steps[i].face, rect.face);
            steps[i].band.style.height = rect.band.toFixed(1) + "px";
        });
        if (scene) {
            scene.resize(width, height);
            scene.fit(fit3);
        }
    };

    const labels = () => {
        const at = labelAt(timeline, progress);
        for (const field of fields) field.forEach((item, i) => {
            const { on, dy } = fieldStyle(at, i, item.held);
            const key = on + "," + dy;
            if (item.shown === key) return;
            item.shown = key;
            item.node.style.opacity = String(on);
            item.node.style.transform = `translate3d(0, ${dy}%, 0)`;
        });
    };

    const numerals = presence => {
        numeralsAt(fit, presence).forEach((on, i) => {
            if (seen[i] === on) return;
            seen[i] = on;
            steps[i].band.style.opacity = String(on);
        });
    };

    const apply = () => {
        if (!still) labels();
        if (!fit) return;
        if (still) {
            putPoster(poster, stateAt(timeline, 0));
            putPoster(second, stateAt(timeline, 1));
            numerals([1, 1, 0]);
            return;
        }
        const state = stateAt(timeline, progress);
        const presence = presenceAt(state);
        numerals(presence);
        if (mode === "live" && scene) {
            scene.set(state, presence);
            if (visible && !document.hidden) {
                scene.draw();
                lastFrame = performance.now();
            } else {
                lastFrame = 0;
            }
        } else {
            putPoster(poster, state);
        }
    };

    const refit = () => {
        layout();
        apply();
    };

    const tick = now => {
        frame = 0;
        if (mode !== "live" || !visible || document.hidden) return;
        frame = requestAnimationFrame(tick);
        if (now - lastFrame < IDLE_FRAME) return;
        lastFrame = now;
        scene.phase((now - start) / 1000);
        scene.draw();
    };

    const wake = () => {
        if (!frame && mode === "live" && visible && !document.hidden) frame = requestAnimationFrame(tick);
    };

    const toPoster = reason => {
        if (fallen) return;
        fallen = true;
        if (stopMonitor) stopMonitor();
        stopMonitor = null;
        if (frame) cancelAnimationFrame(frame);
        frame = 0;
        if (scene) {
            scene.dispose();
            scene = null;
        }
        stage.classList.remove("is-live");
        setMode("poster", reason);
        apply();
    };

    const loadScene = () => {
        if (loading) return loading;
        const limit = (promise, ms, bytes, label) => (net ? net.timeout(promise, net.budget(bytes, ms), label) : promise);
        loading = Promise.all([
            limit(import(SCENE_URL), LIBRARY_LIMIT, LIBRARY_BYTES, "car library"),
            limit(Promise.all([MODEL_URL, CLASSIC_URL].map(url => fetch(url).then(res => {
                if (!res.ok) throw new Error("model " + res.status);
                return res.arrayBuffer();
            }))), MODEL_LIMIT, MODEL_BYTES, "car model")
        ]);
        return loading;
    };

    const pause = () => new Promise(resolve => setTimeout(resolve, 0));

    const goLive = async () => {
        try {
            const [library, bins] = await loadScene();
            if (fallen) return;
            await pause();
            const points = library.decode(bins[0], poolSize(window.innerWidth, navigator.deviceMemory), bins[1]);
            await pause();
            const next = library.createPodium(canvas, {
                points,
                dpr: window.devicePixelRatio || 1,
                onLost: () => toPoster("context-lost")
            });
            try {
                await (net ? net.timeout(next.ready(), 8000, "car compile") : next.ready());
            } catch (error) {
                next.dispose();
                throw error;
            }
            if (fallen) {
                next.dispose();
                return;
            }
            scene = next;
            setMode("live");
            start = performance.now();
            refit();
            stage.classList.add("is-live");
            if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
                window.addEventListener("pointermove", event => {
                    if (!scene) return;
                    scene.pointer((event.clientX / window.innerWidth) * 2 - 1, (event.clientY / window.innerHeight) * 2 - 1);
                    wake();
                }, { passive: true });
            }
            wake();
            if (net) stopMonitor = net.monitor(() => mode === "live" && visible, () => {
                net.flag("slow-frames");
                toPoster("lag");
            });
        } catch (error) {
            toPoster("load-failed");
        }
    };

    const supportsWebGL = () => {
        try {
            const probe = document.createElement("canvas");
            const gl = probe.getContext("webgl2") || probe.getContext("webgl");
            const lose = gl && gl.getExtension("WEBGL_lose_context");
            if (lose) lose.loseContext();
            return !!gl;
        } catch (error) {
            return false;
        }
    };

    const begin = async () => {
        if (net && !net.lite) await net.ready;
        if (net && !net.lite) await net.settled(1500);
        if (net && net.lite) return toPoster("lite");
        if (!supportsWebGL()) return toPoster("no-webgl");
        if (net) net.onChange(() => toPoster("slow-link"));
        await goLive();
    };

    const watcher = new ResizeObserver(refit);
    watcher.observe(stage);
    watcher.observe(list);

    if (still) {
        setMode("static", reduced ? "reduced-motion" : "no-scroll-library");
        refit();
        return;
    }

    root.classList.add("rs-live");
    if (document.readyState !== "complete") ScrollTrigger.refresh();
    setMode("poster", "loading");
    refit();

    const sync = self => {
        progress = self.progress;
        apply();
    };
    ScrollTrigger.create({
        trigger: section,
        start: "top top",
        end: "bottom bottom",
        onUpdate: sync,
        onRefresh: sync
    });
    if (document.readyState === "complete") ScrollTrigger.refresh();

    new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        if (visible) wake();
    }).observe(section);

    document.addEventListener("visibilitychange", wake);

    const kick = () => {
        if ("requestIdleCallback" in window) requestIdleCallback(begin, { timeout: 3000 });
        else setTimeout(begin, 400);
    };
    if (document.readyState === "complete") kick();
    else window.addEventListener("load", kick, { once: true });
}
