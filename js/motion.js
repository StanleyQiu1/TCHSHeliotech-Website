(() => {
    "use strict";

    const root = document.documentElement;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const gsap = window.gsap;
    const ScrollTrigger = window.ScrollTrigger;
    const listeners = new Set();

    const HX = {
        gsap: gsap || null,
        ScrollTrigger: ScrollTrigger || null,
        lenis: null,
        reduced,
        onScroll(fn) {
            listeners.add(fn);
            return () => listeners.delete(fn);
        },
        scrollTo(target, options) {
            if (HX.lenis) HX.lenis.scrollTo(target, options);
            else if (typeof target === "number") window.scrollTo(0, target);
            else if (target && target.scrollIntoView) target.scrollIntoView();
        },
        stop() {
            if (HX.lenis) HX.lenis.stop();
        },
        start() {
            if (HX.lenis) HX.lenis.start();
        }
    };
    window.HX = HX;

    const emit = () => {
        const y = window.scrollY;
        listeners.forEach(fn => fn(y));
    };

    if (gsap && ScrollTrigger) {
        gsap.registerPlugin(ScrollTrigger);
        ScrollTrigger.config({ ignoreMobileResize: true });
    }

    const canSmooth = !reduced && typeof window.Lenis === "function" && gsap && ScrollTrigger;

    if (!canSmooth) {
        let queued = false;
        window.addEventListener("scroll", () => {
            if (queued) return;
            queued = true;
            requestAnimationFrame(() => {
                queued = false;
                emit();
            });
        }, { passive: true });
        if (ScrollTrigger) HX.onScroll(() => ScrollTrigger.update());
        return;
    }

    root.classList.add("has-smooth-scroll");

    const HEAVY = { lerp: .085, wheel: .9 };
    const FOLLOW = { lerp: .055, drive: .3, settle: 600, stop: 150 };
    const MODES = {
        heavy: { all: true },
        hybrid: { follow: true },
        1: { follow: true, edge: 1, hero: "switch", ramp: 300 },
        2: { follow: true, edge: 1, hero: "blend", from: .6 },
        3: { follow: true, edge: 1, hero: "exit", ramp: 700 }
    };
    const mode = (() => {
        try {
            const asked = new URLSearchParams(location.search).get("scroll");
            if (asked === "off") sessionStorage.removeItem("hx-scroll");
            else if (MODES[asked]) sessionStorage.setItem("hx-scroll", asked);
            return MODES[sessionStorage.getItem("hx-scroll")] || MODES[1];
        } catch (error) {
            return MODES[1];
        }
    })();

    let follow = FOLLOW.lerp;
    let lastWheel = -1e9;
    let lastTick = 0;
    let fast = 0;
    let peak = 0;
    let pending = 0;
    let pad = false;
    let released = false;
    if (mode.follow) window.addEventListener("wheel", event => {
        const stamp = event.timeStamp;
        const size = Math.abs(event.deltaY);
        const gap = stamp - lastWheel;
        if (gap > 160) {
            pad = event.deltaMode === 0 && (event.deltaX !== 0 || !Number.isInteger(event.deltaY) || size < 40);
            fast = peak = pending = 0;
            released = false;
        } else {
            pending += size;
            if (gap < 4) return;
            const speed = pending / gap;
            pending = 0;
            if (speed < fast * .4) {
                fast = peak = speed;
                released = false;
            } else {
                fast += (speed - fast) * (1 - Math.exp(-gap / 50));
                peak = Math.max(fast, peak * Math.exp(-gap / 1000));
                if (fast < peak * .85) released = true;
                else if (fast >= peak) released = false;
            }
        }
        lastWheel = stamp;
    }, { passive: true });

    const hero = mode.hero && document.querySelector(".hx-hero");
    const zone = { top: 0, end: -1, bottom: -1 };
    const measure = () => {
        if (!hero) return;
        const stick = hero.querySelector(".hx-hero-stick");
        zone.top = hero.getBoundingClientRect().top + window.scrollY;
        zone.bottom = zone.top + hero.offsetHeight;
        zone.end = zone.bottom - (stick ? stick.offsetHeight : window.innerHeight);
    };
    const smooth = x => {
        const t = Math.min(1, Math.max(0, x));
        return t * t * (3 - 2 * t);
    };
    let held = 0;
    let lerp = mode.all ? HEAVY.lerp : FOLLOW.lerp;
    let lastY = 0;
    let lastTarget = 0;
    let lastDt = 16;
    let hand = 0;
    const heavyAt = (y, dt) => {
        if (mode.all) return 1;
        let weight = 0;
        if (hero && zone.end > zone.top) {
            if (mode.hero === "blend") {
                const start = zone.top + mode.from * (zone.end - zone.top);
                weight = 1 - smooth((y - start) / (zone.end - start));
            } else {
                const goal = y < (mode.hero === "exit" ? zone.bottom : zone.end) ? 1 : 0;
                const step = dt / mode.ramp;
                held = goal > held ? Math.min(goal, held + step) : Math.max(goal, held - step);
                weight = held;
            }
        }
        if (mode.edge) {
            const room = Math.min(y, lenis.limit - y);
            weight = Math.max(weight, 1 - smooth(room / (mode.edge * window.innerHeight)));
        }
        return weight;
    };

    const steer = () => {
        const now = performance.now();
        const dt = Math.min(now - lastTick, 100);
        lastTick = now;
        if (mode.follow) {
            const driving = pad && !released && now - lastWheel < 100;
            follow += ((driving ? FOLLOW.drive : FOLLOW.lerp) - follow) * (1 - Math.exp(-dt / (driving ? 20 : now - lastWheel < 100 ? FOLLOW.settle : FOLLOW.stop)));
        }
        const y = lenis.animatedScroll;
        const target = lenis.targetScroll;
        const weight = heavyAt(y, dt);
        const goal = follow + (HEAVY.lerp - follow) * weight;
        const gap = Math.abs(target - y);
        hand += (Math.abs(target - lastTarget) / Math.max(dt, 1) - hand) * (1 - Math.exp(-dt / 50));
        const room = Math.max(Math.abs(y - lastY) / Math.max(lastDt, 1), hand) * dt;
        const even = room < gap && dt > 0 ? -Math.log(1 - room / gap) / (dt * .06) : goal;
        lerp = mode.edge && goal > lerp ? Math.min(goal, Math.max(lerp, even)) : goal;
        lastY = y;
        lastTarget = target;
        lastDt = dt;
        lenis.options.lerp = lerp;
        lenis.virtualScroll.options.wheelMultiplier = 1 + (HEAVY.wheel - 1) * weight;
        const animate = lenis.animate;
        if (animate.isRunning && animate.lerp) animate.lerp = lerp;
    };

    const lenis = new window.Lenis({
        autoRaf: false,
        lerp: mode.all ? HEAVY.lerp : FOLLOW.lerp,
        wheelMultiplier: mode.all ? HEAVY.wheel : 1,
        touchMultiplier: 1,
        smoothWheel: true,
        syncTouch: false,
        anchors: { offset: 0 },
        stopInertiaOnNavigate: true,
        prevent: node => node.closest && node.closest("[data-lenis-prevent], canvas[data-orbit]")
    });
    HX.lenis = lenis;

    lenis.on("scroll", () => {
        ScrollTrigger.update();
        emit();
    });

    gsap.ticker.add(time => {
        if (!mode.all) steer();
        lenis.raf(time * 1000);
    });
    gsap.ticker.lagSmoothing(0);

    measure();
    ScrollTrigger.addEventListener("refresh", () => {
        lenis.resize();
        measure();
    });

    const fonts = document.fonts;
    if (fonts && fonts.ready) fonts.ready.then(() => ScrollTrigger.refresh());
    window.addEventListener("load", () => ScrollTrigger.refresh(), { once: true });
})();
