import { createLayout, createMotion, spotForPlace } from "./podium-choreo.js";
import { createScene } from "./podium-scene.js";

const PHONE_WIDTH = 600;
const IDLE_EVERY = 2;
const IDLE_SECONDS = 4;

export async function mountPodium(section, { gsap = window.gsap || null, reduced = false } = {}) {
    const spots = [...section.querySelectorAll(".hx-podium-data li")].map(li => spotForPlace(li.dataset.place));
    if (!spots.length) return null;
    const stage = section.querySelector(".hx-podium-stage");
    const compact = Boolean(stage) && stage.clientWidth <= PHONE_WIDTH;
    const layout = createLayout(compact ? "compact" : "wide");
    const count = compact ? 16000 : 38000;
    let scene = null;
    try {
        scene = await createScene(section, { gsap, layout, count });
    } catch (error) {
        scene = null;
    }
    if (!scene) return null;

    const motion = createMotion(layout, spots[0]);
    const clock = () => performance.now() / 1000;
    let shown = -1;
    let visible = true;
    let running = false;
    let skip = 0;
    let quietSince = 0;
    let landsAt = 0;
    let fade = null;

    const frame = () => {
        const now = clock();
        motion.tick(now);
        if (motion.busy(now)) quietSince = now;
        else {
            if (!visible || scene.software || now - quietSince > IDLE_SECONDS) return stop();
            if (++skip % IDLE_EVERY) return;
        }
        scene.draw(motion, now);
        scene.render();
    };
    const start = () => {
        if (running) return;
        running = true;
        quietSince = clock();
        if (gsap) gsap.ticker.add(frame);
        else loop();
    };
    let raf = 0;
    const loop = () => {
        if (!running) return;
        frame();
        raf = requestAnimationFrame(loop);
    };
    function stop() {
        running = false;
        if (gsap) gsap.ticker.remove(frame);
        cancelAnimationFrame(raf);
    }

    const still = index => {
        motion.settle(spots[index], clock());
        scene.draw(motion, clock());
        scene.render();
    };

    const show = (index, instant = false) => {
        if (!spots[index] && spots[index] !== 0) return 0;
        if (index === shown && !instant) return Math.max(0, landsAt - clock());
        shown = index;
        if (fade) fade.kill();
        fade = null;
        if (instant) {
            still(index);
            landsAt = 0;
            return 0;
        }
        if (reduced) {
            landsAt = clock() + 0.22;
            if (!gsap) {
                still(index);
                return 0;
            }
            fade = gsap.timeline()
                .to(scene.canvas, { opacity: 0, duration: 0.16, ease: "power1.in" })
                .add(() => still(index))
                .to(scene.canvas, { opacity: 1, duration: 0.22, ease: "power1.out" });
            return 0.22;
        }
        const landing = motion.go(spots[index], clock());
        landsAt = clock() + landing;
        start();
        return landing;
    };

    if ("IntersectionObserver" in window) {
        new IntersectionObserver(entries => {
            visible = entries[entries.length - 1].isIntersecting;
            if (visible) start();
        }).observe(section);
    }

    scene.resize();
    still(0);
    shown = 0;
    start();
    return { show, frame: scene.frame, count: scene.count };
}
