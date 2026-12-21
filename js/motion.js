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

    const MODES = {
        live: { lerp: .085, wheelMultiplier: .9 },
        hybrid: { lerp: .055, wheelMultiplier: 1, drive: .3, settle: 600, stop: 150 }
    };
    const mode = (() => {
        try {
            const asked = new URLSearchParams(location.search).get("scroll");
            if (asked === "off") sessionStorage.removeItem("hx-scroll");
            else if (MODES[asked]) sessionStorage.setItem("hx-scroll", asked);
            return MODES[sessionStorage.getItem("hx-scroll")] || MODES.live;
        } catch (error) {
            return MODES.live;
        }
    })();
    let lerp = mode.lerp;
    let lastWheel = -1e9;
    let lastTick = 0;
    let fast = 0;
    let peak = 0;
    let pending = 0;
    let pad = false;
    let released = false;
    if (mode.drive) window.addEventListener("wheel", event => {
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

    const steer = () => {
        const now = performance.now();
        const dt = Math.min(now - lastTick, 100);
        lastTick = now;
        const driving = pad && !released && now - lastWheel < 100;
        lerp += ((driving ? mode.drive : mode.lerp) - lerp) * (1 - Math.exp(-dt / (driving ? 20 : now - lastWheel < 100 ? mode.settle : mode.stop)));
        const animate = lenis.animate;
        if (animate.isRunning && animate.lerp) animate.lerp = lerp;
    };

    const lenis = new window.Lenis({
        autoRaf: false,
        lerp: mode.lerp,
        wheelMultiplier: mode.wheelMultiplier,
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
        if (mode.drive) steer();
        lenis.raf(time * 1000);
    });
    gsap.ticker.lagSmoothing(0);

    ScrollTrigger.addEventListener("refresh", () => lenis.resize());

    const fonts = document.fonts;
    if (fonts && fonts.ready) fonts.ready.then(() => ScrollTrigger.refresh());
    window.addEventListener("load", () => ScrollTrigger.refresh(), { once: true });
})();
