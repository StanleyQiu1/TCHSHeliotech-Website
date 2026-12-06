import { lineups, plan, restingState, retarget, sample, velocities } from "./podium-choreo.js";
import { createScene } from "./podium-scene.js";

export async function mountPodium(section, { gsap = window.gsap || null, reduced = false } = {}) {
    const places = [...section.querySelectorAll(".hx-podium-data li")].map(li => Number(li.dataset.place) || 1);
    if (!places.length) return null;
    const lines = lineups(places);
    let scene = null;
    try {
        scene = await createScene(section, { gsap });
    } catch (error) {
        scene = null;
    }
    if (!scene) return null;

    let current = plan(restingState(lines[0]), lines[0]);
    const clock = { t: current.total };
    let tween = null;
    let shown = -1;

    const draw = () => {
        const positions = sample(current, clock.t);
        scene.pose(positions, velocities(current, clock.t), positions.map(p => p.land));
        scene.render();
    };

    const settle = index => {
        current = plan(restingState(lines[index]), lines[index]);
        clock.t = current.total;
        scene.aimMedals(lines[index], true);
        draw();
    };

    const show = (index, instant = false) => {
        if (!lines[index]) return;
        if (index === shown && !instant) return;
        shown = index;
        if (tween) tween.kill();
        tween = null;
        if (instant || !gsap) return settle(index);
        if (reduced) {
            tween = gsap.timeline()
                .to(scene.canvas, { opacity: 0, duration: 0.16, ease: "power1.in" })
                .add(() => settle(index))
                .to(scene.canvas, { opacity: 1, duration: 0.22, ease: "power1.out" });
            return;
        }
        current = retarget(current, Math.min(clock.t, current.total), lines[index]);
        scene.aimMedals(lines[index], false);
        clock.t = 0;
        tween = gsap.to(clock, { t: current.total, duration: current.total, ease: "none", onUpdate: draw });
    };

    scene.resize();
    settle(0);
    shown = 0;
    return { show, frame: scene.frame };
}
