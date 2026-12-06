import { TIMING, lineups, plan, restingState, retarget, sample } from "./podium-choreo.js";
import { createType } from "./podium-type.js";
import { createScene } from "./podium-scene.js";

const HYSTERESIS = 0.14;

export function mountPodium(section) {
    const gsap = window.gsap || null;
    const ScrollTrigger = window.ScrollTrigger || null;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const type = createType(section, gsap, reduced);
    const count = type.items.length;
    const lines = lineups(type.items.map(item => item.place));
    const bar = section.querySelector(".hx-podium-foot .hx-reel-bar span");

    let scene = null;
    try {
        scene = createScene(section, { reduced });
    } catch (error) {
        scene = null;
    }
    if (!scene) section.classList.add("no-webgl");

    let current = plan(restingState(lines[0]), lines[0]);
    const clock = { t: current.total };
    let tween = null;

    const draw = () => {
        const positions = sample(current, clock.t);
        const before = clock.t > 1 / 60 ? sample(current, clock.t - 1 / 60) : null;
        const landing = current.paths.map((path, i) => (path.moving ? positions[i].land : 1));
        scene.pose(positions, before, landing);
        scene.render();
    };

    const settle = index => {
        if (tween) tween.kill();
        current = plan(restingState(lines[index]), lines[index]);
        clock.t = current.total;
        if (!scene) return;
        scene.aimMedals(lines[index], true);
        draw();
    };

    const travel = index => {
        if (!scene) return;
        if (!gsap) return settle(index);
        if (reduced) {
            if (tween) tween.kill();
            tween = gsap.timeline()
                .to(scene.canvas, { opacity: 0, duration: 0.16, ease: "power1.in" })
                .add(() => settle(index))
                .to(scene.canvas, { opacity: 1, duration: 0.22, ease: "power1.out" });
            return;
        }
        current = retarget(current, Math.min(clock.t, current.total), lines[index]);
        scene.aimMedals(lines[index], false);
        clock.t = 0;
        if (tween) tween.kill();
        tween = gsap.to(clock, { t: current.total, duration: current.total, ease: "none", onUpdate: draw });
    };

    let setBar = value => {
        bar.style.transform = `scaleX(${value})`;
    };
    if (gsap && bar) setBar = gsap.quickSetter(bar, "scaleX");

    let active = -1;
    const setProgress = progress => {
        if (bar) setBar(Math.max(0.02, progress));
        const raw = progress * count - 0.5;
        const candidate = Math.min(count - 1, Math.max(0, Math.round(raw)));
        if (candidate === active) return;
        if (active >= 0 && Math.abs(raw - active) < 0.5 + HYSTERESIS) return;
        const first = active < 0;
        active = candidate;
        if (first) {
            type.show(candidate);
            settle(candidate);
            return;
        }
        type.show(candidate);
        travel(candidate);
    };

    if (scene) {
        scene.resize();
        settle(0);
    }

    if (gsap && ScrollTrigger) {
        const trigger = ScrollTrigger.create({
            trigger: section,
            start: "top top",
            end: "bottom bottom",
            onUpdate: self => setProgress(self.progress),
            onRefresh: self => {
                if (scene) scene.resize();
                setProgress(self.progress);
                if (scene && !(tween && tween.isActive())) draw();
            }
        });
        setProgress(trigger.progress);
    } else {
        const measure = () => {
            const rect = section.getBoundingClientRect();
            const span = rect.height - window.innerHeight;
            setProgress(span > 0 ? Math.min(1, Math.max(0, -rect.top / span)) : 0);
        };
        if (window.HX && window.HX.onScroll) window.HX.onScroll(measure);
        else window.addEventListener("scroll", measure, { passive: true });
        measure();
    }
    return { duration: TIMING.duration };
}
