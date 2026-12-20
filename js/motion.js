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

    const DRIVE_LERP = .2;
    const GLIDE_LERP = .085;
    let pad = false;
    let lastWheel = -1e9;
    const lenis = new window.Lenis({
        autoRaf: false,
        lerp: DRIVE_LERP,
        wheelMultiplier: 1.15,
        touchMultiplier: 1,
        smoothWheel: true,
        syncTouch: false,
        anchors: { offset: 0 },
        stopInertiaOnNavigate: true,
        prevent: node => node.closest && node.closest("[data-lenis-prevent], canvas[data-orbit]"),
        virtualScroll: ({ event }) => {
            if (event.type !== "wheel") return true;
            if (event.timeStamp - lastWheel > 220) {
                pad = event.deltaMode === 0 && (event.deltaX !== 0 || !Number.isInteger(event.deltaY) || Math.abs(event.deltaY) < 40);
                if (pad && lenis.isSmooth) lenis.reset();
            }
            lastWheel = event.timeStamp;
            return !pad;
        }
    });
    HX.lenis = lenis;

    lenis.on("scroll", () => {
        ScrollTrigger.update();
        emit();
    });

    gsap.ticker.add(time => {
        const animate = lenis.animate;
        if (animate && animate.isRunning && animate.lerp) {
            animate.lerp = performance.now() - lastWheel < 90 ? DRIVE_LERP : GLIDE_LERP;
        }
        lenis.raf(time * 1000);
    });
    gsap.ticker.lagSmoothing(0);

    ScrollTrigger.addEventListener("refresh", () => lenis.resize());

    const fonts = document.fonts;
    if (fonts && fonts.ready) fonts.ready.then(() => ScrollTrigger.refresh());
    window.addEventListener("load", () => ScrollTrigger.refresh(), { once: true });
})();
