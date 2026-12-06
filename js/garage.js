const section = document.querySelector("#garage");

if (section) {
    const stage = section.querySelector(".garage-stage");
    const canvas = section.querySelector(".garage-canvas");
    const status = section.querySelector(".garage-status");
    const picks = [...section.querySelectorAll(".garage-pick")];
    const showcase = document.querySelector("#vehicle");
    const after = document.querySelector("#systems");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
    const TOUR_LEAD = 1400;
    const TOUR_SHOWCASE = 16000;
    const TOUR_TAIL = 1200;

    let garage = null;
    let busy = false;
    let tour = 0;
    let pending = 0;
    let inView = false;

    const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
    const easeInOut = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    const nameOf = id => picks.find(pick => pick.dataset.car === id)?.dataset.name || id;

    function announce(text) {
        if (status) status.textContent = text;
    }

    function markHover(id) {
        picks.forEach(pick => pick.classList.toggle("is-hover", pick.dataset.car === id));
        if (garage) garage.setHover(id);
    }

    function placePicks(anchors) {
        anchors.forEach(anchor => {
            const pick = picks.find(item => item.dataset.car === anchor.id);
            if (!pick) return;
            pick.style.setProperty("--gx", `${(anchor.x * 100).toFixed(2)}%`);
            pick.style.setProperty("--gy", `${(anchor.y * 100).toFixed(2)}%`);
            pick.classList.toggle("is-gone", anchor.gone);
        });
    }

    function listenForCancel(active) {
        ["wheel", "touchstart", "keydown", "pointerdown"].forEach(type => {
            if (active) window.addEventListener(type, stopTour, { capture: true, passive: true });
            else window.removeEventListener(type, stopTour, true);
        });
    }

    function stopTour() {
        if (!tour && !pending) return;
        clearTimeout(pending);
        pending = 0;
        cancelAnimationFrame(tour);
        tour = 0;
        section.classList.remove("is-touring");
        listenForCancel(false);
        if (!inView) resetGarage();
    }

    function scrollToY(top) {
        const lenis = window.HX && window.HX.lenis;
        if (lenis) lenis.scrollTo(top, { immediate: true, force: true });
        else window.scrollTo({ top, behavior: "instant" });
    }

    function documentTop(element) {
        return element.getBoundingClientRect().top + window.scrollY;
    }

    function runTour() {
        if (!showcase) return;
        const showcaseTop = documentTop(showcase);
        const showcaseEnd = showcaseTop + showcase.offsetHeight - window.innerHeight;
        const finish = after ? documentTop(after) - (document.querySelector(".site-header")?.offsetHeight || 0) : showcaseEnd;
        if (reducedMotion.matches) {
            scrollToY(showcaseTop);
            focusShowcase();
            return;
        }
        const start = window.scrollY;
        const legs = [
            { from: start, to: showcaseTop, duration: TOUR_LEAD, ease: easeInOut },
            { from: showcaseTop, to: showcaseEnd, duration: TOUR_SHOWCASE, ease: t => t },
            { from: showcaseEnd, to: finish, duration: TOUR_TAIL, ease: easeInOut }
        ];
        const total = legs.reduce((sum, leg) => sum + leg.duration, 0);
        let began = 0;
        section.classList.add("is-touring");
        listenForCancel(true);
        focusShowcase();
        const frame = now => {
            if (!began) began = now;
            let elapsed = now - began;
            let top = finish;
            for (const leg of legs) {
                if (elapsed <= leg.duration) {
                    top = leg.from + (leg.to - leg.from) * leg.ease(clamp(elapsed / leg.duration));
                    break;
                }
                elapsed -= leg.duration;
            }
            scrollToY(top);
            if (now - began < total) tour = requestAnimationFrame(frame);
            else stopTour();
        };
        tour = requestAnimationFrame(frame);
    }

    function focusShowcase() {
        if (!showcase) return;
        if (!showcase.hasAttribute("tabindex")) showcase.setAttribute("tabindex", "-1");
        showcase.focus({ preventScroll: true });
    }

    function choose(id) {
        if (busy) return;
        busy = true;
        section.dataset.picked = id;
        markHover(null);
        announce(`${nameOf(id)} is driving out. Showing the vehicle tour.`);
        if (garage && !reducedMotion.matches) {
            garage.drive(id);
            listenForCancel(true);
            pending = setTimeout(() => {
                pending = 0;
                runTour();
            }, 650);
        } else {
            if (garage) garage.drive(id);
            runTour();
        }
    }

    function resetGarage() {
        if (tour || pending) return;
        busy = false;
        delete section.dataset.picked;
        picks.forEach(pick => pick.classList.remove("is-gone", "is-hover"));
        if (garage) garage.reset();
    }

    picks.forEach(pick => {
        const id = pick.dataset.car;
        pick.addEventListener("click", () => choose(id));
        pick.addEventListener("pointerenter", () => finePointer.matches && !busy && markHover(id));
        pick.addEventListener("pointerleave", () => finePointer.matches && markHover(null));
        pick.addEventListener("focus", () => !busy && markHover(id));
        pick.addEventListener("blur", () => markHover(null));
    });

    stage.addEventListener("pointermove", event => {
        if (!garage || busy || event.pointerType !== "mouse") return;
        const rect = stage.getBoundingClientRect();
        garage.setSway(((event.clientX - rect.left) / rect.width) * 2 - 1);
        if (event.target.closest(".garage-pick")) return;
        const id = garage.pick(event.clientX, event.clientY);
        stage.classList.toggle("is-pointing", Boolean(id));
        markHover(id);
    });

    stage.addEventListener("pointerleave", () => {
        stage.classList.remove("is-pointing");
        if (!garage) return;
        garage.setSway(0);
        if (!busy) markHover(null);
    });

    canvas.addEventListener("click", event => {
        if (!garage || busy) return;
        const id = garage.pick(event.clientX, event.clientY);
        if (id) choose(id);
    });

    let scrollFrame = 0;
    window.addEventListener("scroll", () => {
        if (!garage || !inView || scrollFrame) return;
        scrollFrame = requestAnimationFrame(() => {
            scrollFrame = 0;
            const rect = section.getBoundingClientRect();
            garage.setScroll(clamp((window.innerHeight - rect.top) / (window.innerHeight + rect.height)) - 0.5);
        });
    }, { passive: true });

    function supportsWebGL() {
        try {
            const probe = document.createElement("canvas");
            return Boolean(probe.getContext("webgl2") || probe.getContext("webgl"));
        } catch {
            return false;
        }
    }

    async function boot() {
        if (!supportsWebGL()) {
            section.classList.add("is-static");
            return;
        }
        section.classList.add("is-loading");
        try {
            const { createGarage } = await import("./garage-scene.js?v=2");
            garage = await createGarage(canvas, {
                reducedMotion: reducedMotion.matches,
                onFrame: placePicks,
                onLost: () => section.classList.replace("is-live", "is-static")
            });
            garage.setVisible(inView);
            window.addEventListener("resize", () => garage.resize());
            section.classList.remove("is-loading");
            section.classList.add("is-live");
        } catch (error) {
            section.classList.remove("is-loading");
            section.classList.add("is-static");
        }
    }

    const loadWatch = new IntersectionObserver(entries => {
        if (!entries.some(entry => entry.isIntersecting)) return;
        loadWatch.disconnect();
        boot();
    }, { rootMargin: "900px 0px" });
    loadWatch.observe(section);

    new IntersectionObserver(([entry]) => {
        inView = entry.isIntersecting;
        if (garage) garage.setVisible(inView);
        if (!inView) resetGarage();
    }).observe(section);
}
