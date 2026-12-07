import { SCRUB, createLayout, createPath, spotForPlace } from "./podium-choreo.js";
import { buildMotes, buildPoints, decodeFigure } from "./podium-points.js";
import { createScene } from "./podium-scene.js";

const PHONE_WIDTH = 600;
const IDLE_SECONDS = 8;
const IDLE_FPS = 30;
const SETS = {
    desktop: { take: 45000, expand: 3, sparks: 1400, bokeh: 22 },
    phone: { take: 30000, expand: 3, sparks: 520, bokeh: 16 },
    software: { take: 8000, expand: 3, sparks: 500, bokeh: 20 }
};
const FIGURE_URL = new URL("../models/podium-figure-points.bin?v=3", import.meta.url);

async function loadFigure() {
    const response = await fetch(FIGURE_URL);
    if (!response.ok) throw new Error("figure points missing");
    return decodeFigure(await response.arrayBuffer());
}

export async function mountPodium(section, { gsap = window.gsap || null, reduced = false, edge = SCRUB.edge } = {}) {
    const places = [...section.querySelectorAll(".hx-podium-data li")].map(li => spotForPlace(li.dataset.place));
    if (places.length < 1) return null;
    const stage = section.querySelector(".hx-podium-stage");
    const compact = Boolean(stage) && stage.clientWidth <= PHONE_WIDTH;
    const layout = createLayout(compact ? "compact" : "wide");
    const path = createPath(layout, places, edge);
    let decoded;
    try {
        decoded = await loadFigure();
    } catch (error) {
        return null;
    }
    let scene = null;
    try {
        scene = await createScene(section, {
            gsap,
            layout,
            build: software => {
                const set = software ? SETS.software : compact ? SETS.phone : SETS.desktop;
                return { figure: buildPoints(decoded, set), motes: buildMotes(set.sparks, set.bokeh) };
            }
        });
    } catch (error) {
        scene = null;
    }
    if (!scene) return null;

    const clock = () => performance.now() / 1000;
    let position = 0;
    let drawn = Number.NaN;
    let visible = true;
    let running = false;
    let inFlight = false;
    let quietSince = 0;
    let paintedAt = 0;
    let fade = null;
    let raf = 0;

    const paint = now => {
        drawn = position;
        paintedAt = now;
        inFlight = scene.draw(path, position, now);
        scene.render();
    };

    const frame = () => {
        const now = clock();
        if (position !== drawn) {
            quietSince = now;
            return paint(now);
        }
        if (!visible || scene.software || reduced || now - quietSince > IDLE_SECONDS) return stop();
        if (inFlight || now - paintedAt >= 1 / IDLE_FPS - 0.002) paint(now);
    };
    const loop = () => {
        if (!running) return;
        frame();
        raf = requestAnimationFrame(loop);
    };
    const start = () => {
        if (running) return;
        running = true;
        quietSince = clock();
        if (gsap) gsap.ticker.add(frame);
        else loop();
    };
    function stop() {
        running = false;
        if (gsap) gsap.ticker.remove(frame);
        cancelAnimationFrame(raf);
    }

    const scrub = value => {
        position = value;
        start();
    };

    const still = index => {
        position = index;
        paint(clock());
    };

    let shown = -1;
    const show = (index, instant = false) => {
        if (index === shown && !instant) return;
        shown = index;
        if (fade) fade.kill();
        fade = null;
        if (instant || !gsap) return still(index);
        fade = gsap.timeline()
            .to(scene.canvas, { opacity: 0, duration: 0.16, ease: "power1.in" })
            .add(() => still(index))
            .to(scene.canvas, { opacity: 1, duration: 0.22, ease: "power1.out" });
    };

    if ("IntersectionObserver" in window) {
        new IntersectionObserver(entries => {
            visible = entries[entries.length - 1].isIntersecting;
            if (visible) start();
        }).observe(section);
    }

    scene.resize();
    paint(clock());
    start();
    return { show, scrub, frame: scene.frame, count: scene.count, motes: scene.motes };
}
