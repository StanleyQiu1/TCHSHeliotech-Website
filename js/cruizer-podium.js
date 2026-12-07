import {
    POSES, bandOf, blendBoxes, extent, fitBox, focusFromE, lerp, poolSize, stateAt
} from "./cruizer-choreo.js";

const section = document.querySelector(".rs");
const stick = section && section.querySelector(".rs-stick");
const rows = section ? [...section.querySelectorAll(".rs-row")] : [];

const MODEL_URL = new URL("../models/cruizer-points.bin?v=1", import.meta.url);
const SCENE_URL = "./cruizer-scene.js?v=1";
const LIBRARY_LIMIT = 10000;
const MODEL_LIMIT = 12000;
const POSTER_ASPECT = 1000 / 352;
const IDLE_FRAME = 1000 / 30;

if (section && stick && rows.length) boot();

function boot() {
    const net = window.HXNet || null;
    const places = rows.map(row => Number(row.dataset.place) || 1);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const root = document.documentElement;

    const host = document.createElement("div");
    host.className = "rs-car";
    host.setAttribute("aria-hidden", "true");
    const poster = document.createElement("div");
    poster.className = "rs-poster";
    const canvas = document.createElement("canvas");
    canvas.className = "rs-canvas";
    host.append(canvas, poster);
    stick.append(host);

    let mode = "idle";
    let scene = null;
    let stopMonitor = null;
    let visible = false;
    let lastBox = null;
    let width = 0;
    let height = 0;
    let frame = 0;
    let lastFrame = 0;
    let start = 0;
    let dirty = true;
    let loading = null;

    const setMode = next => {
        mode = next;
        host.dataset.mode = next;
        if (next === "static" && stick.firstChild !== host) stick.prepend(host);
    };

    const rowBox = row => {
        const stickRect = stick.getBoundingClientRect();
        const r = row.getBoundingClientRect();
        let top = Infinity;
        let bottom = -Infinity;
        for (const sel of [".rs-year", ".rs-meta", ".rs-desc"]) {
            const el = row.querySelector(sel);
            if (!el) continue;
            const b = el.getBoundingClientRect();
            if (!b.width || !b.height) continue;
            top = Math.min(top, b.top);
            bottom = Math.max(bottom, b.bottom);
        }
        if (!isFinite(top)) return null;
        const tile = row.querySelector(".rs-tile");
        const tileLeft = tile ? tile.getBoundingClientRect().left : r.right;
        const shift = box => ({ x0: box.x0 - stickRect.left, x1: box.x1 - stickRect.left, y0: box.y0 - stickRect.top, y1: box.y1 - stickRect.top });
        return shift(bandOf({ left: r.left, top: r.top, bottom: r.bottom }, { top, bottom }, tileLeft));
    };

    const measure = () => {
        const es = rows.map(row => Number(row.dataset.e));
        if (es.some(Number.isNaN)) return null;
        const focus = focusFromE(es);
        const state = stateAt(focus, places);
        const boxes = rows.map((row, i) => (es[i] > 0.04 ? rowBox(row) : null));
        let box = blendBoxes(boxes, es.map(e => e * e));
        if (!box) box = lastBox;
        if (!box) return null;
        lastBox = box;
        const align = lerp(state.alignA, state.alignB, state.w);
        const fit = fitBox(box, align);
        return { state, fit };
    };

    const place = () => {
        if (mode !== "live" && mode !== "poster") return;
        const next = measure();
        if (!next) return;
        const { state, fit } = next;
        if (mode === "live" && scene) {
            scene.set(state, { x: fit.cx, y: fit.cy }, fit.scale);
            dirty = true;
            drawOnce();
        } else if (mode === "poster") {
            const w = extent(POSES[0].yaw).w * fit.scale;
            const h = w / POSTER_ASPECT;
            poster.style.width = w.toFixed(1) + "px";
            poster.style.transform = `translate3d(${(fit.cx - w / 2).toFixed(1)}px, ${(fit.cy - h / 2).toFixed(1)}px, 0)`;
            poster.style.setProperty("--silver", lerp(state.silverA, state.silverB, state.w).toFixed(3));
        }
    };

    const measureSize = () => {
        const rect = stick.getBoundingClientRect();
        width = Math.round(rect.width);
        height = Math.round(rect.height);
        if (scene) scene.resize(width, height);
    };

    const drawOnce = () => {
        if (!scene || !dirty) return;
        dirty = false;
        scene.draw();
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
        if (!frame && mode === "live" && visible && !document.hidden && !reduced) frame = requestAnimationFrame(tick);
    };

    const toPoster = reason => {
        if (mode === "poster" || mode === "static") return;
        if (stopMonitor) stopMonitor();
        stopMonitor = null;
        if (frame) cancelAnimationFrame(frame);
        frame = 0;
        if (scene) {
            scene.dispose();
            scene = null;
        }
        host.dataset.reason = reason;
        setMode("poster");
        place();
    };

    const loadScene = () => {
        if (loading) return loading;
        const work = (async () => {
            const limit = (promise, ms, label) => (net ? net.timeout(promise, ms, label) : promise);
            const [library, bin] = await Promise.all([
                limit(import(SCENE_URL), LIBRARY_LIMIT, "car library"),
                limit(fetch(MODEL_URL).then(res => {
                    if (!res.ok) throw new Error("model " + res.status);
                    return res.arrayBuffer();
                }), MODEL_LIMIT, "car model")
            ]);
            return { library, bin };
        })();
        loading = work;
        loading.catch(() => { loading = null; });
        return loading;
    };

    const goLive = async () => {
        try {
            const { library, bin } = await loadScene();
            if (mode !== "idle") return;
            const dpr = window.devicePixelRatio || 1;
            await new Promise(resolve => setTimeout(resolve, 0));
            const points = library.decode(bin, poolSize(window.innerWidth, navigator.deviceMemory));
            await new Promise(resolve => setTimeout(resolve, 0));
            const next = library.createCruizer(canvas, { points, dpr, onLost: () => toPoster("context-lost") });
            try {
                await next.ready();
            } catch (error) {
                next.dispose();
                throw error;
            }
            if (mode !== "idle") {
                next.dispose();
                return;
            }
            scene = next;
            measureSize();
            setMode("live");
            start = performance.now();
            place();
            host.classList.add("is-live");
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
        if (!supportsWebGL() || (net && net.lite)) {
            setMode("poster");
            place();
            return;
        }
        if (net) net.onChange(() => toPoster("slow-link"));
        await goLive();
    };

    const { ScrollTrigger } = window;
    if (root.classList.contains("rs-static") || !ScrollTrigger || !window.gsap || reduced) {
        setMode("static");
        poster.style.setProperty("--silver", "1");
        return;
    }

    setMode("idle");
    const sync = () => Promise.resolve().then(place);
    ScrollTrigger.create({
        trigger: section,
        start: "top top",
        end: "bottom bottom",
        onUpdate: sync,
        onRefresh: sync
    });

    new ResizeObserver(() => {
        measureSize();
        sync();
    }).observe(stick);

    new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        if (visible) wake();
    }, { rootMargin: "200px 0px" }).observe(section);

    document.addEventListener("visibilitychange", wake);

    const kick = () => {
        const run = () => begin();
        if ("requestIdleCallback" in window) requestIdleCallback(run, { timeout: 3000 });
        else setTimeout(run, 400);
    };
    if (document.readyState === "complete") kick();
    else window.addEventListener("load", kick, { once: true });
}
