const section = document.querySelector("#garage");

if (section) {
    const stage = section.querySelector(".garage-stage");
    const canvas = section.querySelector(".garage-canvas");
    const status = section.querySelector(".garage-status");
    const skip = section.querySelector(".garage-skip");
    const picks = [...section.querySelectorAll(".garage-pick")];
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
    const TOUR_LEAD = 1400;
    const TOUR_HOLD = 4500;
    const TOUR_MOVE = 1000;
    const TOUR_TAIL = 1200;
    const TOUR_LINEAR = 16000;
    const CLEAR_AT = 0.7;
    const CLEAR_CEILING = 2500;
    const TAKEOVER = 4;
    const STOP_KEYS = new Set(["Escape", " ", "Spacebar", "PageUp", "PageDown", "Home", "End", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);
    const motion = window.HX || null;
    const smooth = () => (motion && motion.lenis) || null;

    let showcase = null;
    let after = null;
    let garage = null;
    let busy = false;
    let tour = 0;
    let pending = 0;
    let inView = false;
    let lastTop = null;
    let returning = false;
    let wantFocus = false;
    let pickedAt = 0;
    let lastPointerMove = -Infinity;
    const box = { width: 0, height: 0 };

    const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
    const easeInOut = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    const nameOf = id => picks.find(pick => pick.dataset.car === id)?.dataset.name || id;
    const walks = [...document.querySelectorAll("[data-garage-walk]")];

    function openWalk(id) {
        let changed = false;
        walks.forEach(walk => {
            const open = walk.dataset.garageWalk === id;
            if (walk.classList.contains("is-open") !== open) changed = true;
            walk.classList.toggle("is-open", open);
        });
        if (!changed) return;
        smooth()?.resize?.();
        motion?.ScrollTrigger?.refresh?.();
        window.dispatchEvent(new Event("resize"));
    }

    const walkFor = href => walks.find(walk => walk.id && `#${walk.id}` === href);

    if (walks.length) {
        document.documentElement.classList.add("garage-gate");
        const linked = walkFor(window.location.hash);
        if (linked) openWalk(linked.dataset.garageWalk);
        document.addEventListener("click", event => {
            const link = event.target.closest?.("a[href^='#']");
            const walk = link && walkFor(link.getAttribute("href"));
            if (walk) openWalk(walk.dataset.garageWalk);
        }, true);
    }

    function announce(text) {
        if (status) status.textContent = text;
    }

    function markHover(id) {
        picks.forEach(pick => pick.classList.toggle("is-hover", pick.dataset.car === id));
        if (garage) garage.setHover(id);
    }

    function setPicksInert(value) {
        picks.forEach(pick => {
            if (pick.inert !== value) pick.inert = value;
        });
    }

    function measure() {
        box.width = stage.clientWidth;
        box.height = stage.clientHeight;
    }

    function placePicks(anchors) {
        anchors.forEach(anchor => {
            const pick = picks.find(item => item.dataset.car === anchor.id);
            if (!pick) return;
            pick.style.setProperty("--px", `${(anchor.x * box.width).toFixed(1)}px`);
            pick.style.setProperty("--py", `${(anchor.y * box.height).toFixed(1)}px`);
            if (pick.classList.contains("is-gone") !== anchor.gone) pick.classList.toggle("is-gone", anchor.gone);
        });
    }

    function onSkip(event) {
        return Boolean(skip) && event.target instanceof Element && skip.contains(event.target);
    }

    function cancelInput(event) {
        if (event.type === "keydown") {
            if (event.ctrlKey || event.altKey || event.metaKey || !STOP_KEYS.has(event.key)) return;
            if (onSkip(event) && event.key !== "Escape") return;
        } else if (onSkip(event)) return;
        stopTour();
    }

    function listenForCancel(active) {
        ["wheel", "touchstart", "keydown", "pointerdown"].forEach(type => {
            if (active) window.addEventListener(type, cancelInput, { capture: true, passive: true });
            else window.removeEventListener(type, cancelInput, true);
        });
    }

    function showSkip(active) {
        if (!skip) return;
        skip.inert = !active;
        if (active) skip.focus({ preventScroll: true });
    }

    function syncSmooth() {
        const lenis = smooth();
        if (lenis && lenis.isScrolling !== "smooth") lenis.reset();
    }

    function stopTour(moveFocus) {
        if (!tour && !pending) return;
        const hadFocus = moveFocus === true || (Boolean(skip) && document.activeElement === skip);
        clearTimeout(pending);
        pending = 0;
        cancelAnimationFrame(tour);
        tour = 0;
        lastTop = null;
        section.classList.remove("is-touring");
        listenForCancel(false);
        syncSmooth();
        settle(hadFocus);
        showSkip(false);
    }

    function settle(moveFocus = false) {
        if (inView) bringBack(moveFocus);
        else {
            resetGarage();
            if (moveFocus) focusShowcase();
        }
    }

    function bringBack(moveFocus = false) {
        const picked = section.dataset.picked;
        if (!picked) return;
        const restore = () => {
            if (!returning || tour || pending) return;
            returning = false;
            wantFocus = false;
            finishReset();
            if (moveFocus) picks.find(pick => pick.dataset.car === picked)?.focus({ preventScroll: true });
        };
        announce(`${nameOf(picked)} is back in its bay.`);
        returning = true;
        wantFocus = moveFocus;
        if (garage) garage.home().then(restore);
        else restore();
    }

    function finishReset() {
        busy = false;
        delete section.dataset.picked;
        picks.forEach(pick => pick.classList.remove("is-gone", "is-hover"));
        setPicksInert(false);
    }

    function resetGarage() {
        if (tour || pending) return;
        returning = false;
        finishReset();
        if (garage) garage.reset();
    }

    function scrollToY(top) {
        const lenis = smooth();
        if (lenis) lenis.scrollTo(top, { immediate: true, force: true });
        else window.scrollTo(0, top);
    }

    function tookOver() {
        if (lastTop === null) return false;
        if (Math.abs(window.scrollY - lastTop) > TAKEOVER) return true;
        const lenis = smooth();
        return Boolean(lenis) && (lenis.isScrolling === "smooth" || Math.abs(lenis.targetScroll - lastTop) > TAKEOVER);
    }

    function documentTop(element) {
        return element.getBoundingClientRect().top + window.scrollY;
    }

    function storyStops(showcaseTop) {
        const travel = Math.max(1, showcase.offsetHeight - window.innerHeight);
        return [...showcase.querySelectorAll("[data-model-step]")]
            .map(step => ({ start: Number(step.dataset.start), end: Number(step.dataset.end) }))
            .filter(step => Number.isFinite(step.start) && Number.isFinite(step.end) && step.end > step.start)
            .sort((a, b) => a.start - b.start)
            .map(({ start, end }) => {
                const middle = (start + end) / 2;
                const drift = (end - start) * 0.15;
                return [showcaseTop + (middle - drift) * travel, showcaseTop + (middle + drift) * travel];
            });
    }

    function tourLegs(start, showcaseTop, finish) {
        const stops = storyStops(showcaseTop);
        if (!stops.length) {
            const showcaseEnd = showcaseTop + showcase.offsetHeight - window.innerHeight;
            return [
                { from: start, to: showcaseTop, duration: TOUR_LEAD, ease: easeInOut },
                { from: showcaseTop, to: showcaseEnd, duration: TOUR_LINEAR, ease: t => t },
                { from: showcaseEnd, to: finish, duration: TOUR_TAIL, ease: easeInOut }
            ];
        }
        const legs = [{ from: start, to: stops[0][0], duration: TOUR_LEAD, ease: easeInOut }];
        stops.forEach(([from, to], index) => {
            legs.push({ from, to, duration: TOUR_HOLD, ease: easeInOut });
            const next = stops[index + 1];
            if (next) legs.push({ from: to, to: next[0], duration: TOUR_MOVE, ease: easeInOut });
        });
        legs.push({ from: stops.at(-1)[1], to: finish, duration: TOUR_TAIL, ease: easeInOut });
        return legs;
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
        const legs = tourLegs(window.scrollY, showcaseTop, finish);
        const total = legs.reduce((sum, leg) => sum + leg.duration, 0);
        let began = 0;
        section.classList.add("is-touring");
        listenForCancel(true);
        showSkip(true);
        lastTop = window.scrollY;
        const frame = now => {
            if (tookOver()) {
                stopTour();
                return;
            }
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
            lastTop = window.scrollY;
            if (now - began < total) tour = requestAnimationFrame(frame);
            else finishTour();
        };
        tour = requestAnimationFrame(frame);
    }

    function finishTour() {
        const hadFocus = Boolean(skip) && document.activeElement === skip;
        tour = 0;
        lastTop = null;
        section.classList.remove("is-touring");
        listenForCancel(false);
        syncSmooth();
        if (hadFocus && after) {
            if (!after.hasAttribute("tabindex")) after.setAttribute("tabindex", "-1");
            after.focus({ preventScroll: true });
        }
        showSkip(false);
        settle(false);
    }

    function focusShowcase() {
        if (!showcase) return;
        if (!showcase.hasAttribute("tabindex")) showcase.setAttribute("tabindex", "-1");
        showcase.focus({ preventScroll: true });
    }

    function target(selector, fallback) {
        if (selector) {
            try {
                const found = document.querySelector(selector);
                if (found) return found;
            } catch {}
        }
        return fallback;
    }

    function aim(id) {
        const pick = picks.find(item => item.dataset.car === id);
        showcase = target(pick?.dataset.tour, document.querySelector(".vehicle-story"));
        after = target(pick?.dataset.tourEnd, showcase?.nextElementSibling || null);
    }

    function choose(id) {
        if (busy) return;
        busy = true;
        openWalk(id);
        aim(id);
        section.dataset.picked = id;
        markHover(null);
        setPicksInert(true);
        if (garage && !reducedMotion.matches) {
            announce(`${nameOf(id)} is driving out, then the page tours the vehicle. Press Escape or scroll to stop.`);
            pickedAt = window.scrollY;
            const go = () => {
                if (!pending) return;
                clearTimeout(pending);
                pending = 0;
                if (Math.abs(window.scrollY - pickedAt) > TAKEOVER) {
                    listenForCancel(false);
                    settle(false);
                    return;
                }
                runTour();
            };
            listenForCancel(true);
            pending = setTimeout(go, CLEAR_CEILING);
            garage.drive(id, { clear: CLEAR_AT, onClear: go });
        } else {
            announce(`${nameOf(id)} picked. Showing the vehicle.`);
            if (garage) garage.drive(id);
            runTour();
        }
    }

    picks.forEach(pick => {
        const id = pick.dataset.car;
        pick.addEventListener("click", () => choose(id));
        pick.addEventListener("pointerenter", () => finePointer.matches && !busy && markHover(id));
        pick.addEventListener("pointerleave", () => finePointer.matches && !busy && markHover(null));
        pick.addEventListener("focus", () => !busy && markHover(id));
        pick.addEventListener("blur", () => !busy && markHover(null));
    });

    if (skip) {
        skip.inert = true;
        skip.addEventListener("click", () => stopTour(true));
    }

    function point(event) {
        if (!garage || busy) return;
        const rect = stage.getBoundingClientRect();
        garage.setSway(((event.clientX - rect.left) / rect.width) * 2 - 1);
        if (event.target instanceof Element && event.target.closest(".garage-pick")) return;
        const id = garage.pick(event.clientX, event.clientY);
        stage.classList.toggle("is-pointing", Boolean(id));
        markHover(id);
    }

    stage.addEventListener("pointermove", event => {
        if (event.pointerType === "touch") return;
        lastPointerMove = event.timeStamp;
        point(event);
    });

    stage.addEventListener("mousemove", event => {
        if (!finePointer.matches || event.timeStamp - lastPointerMove < 100) return;
        point(event);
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

    function parallax() {
        if (!garage || !inView) return;
        const rect = section.getBoundingClientRect();
        garage.setScroll(clamp((window.innerHeight - rect.top) / (window.innerHeight + rect.height)) - 0.5);
    }

    window.addEventListener("scroll", () => {
        if (pending && Math.abs(window.scrollY - pickedAt) > TAKEOVER) stopTour();
    }, { passive: true });

    if (motion && typeof motion.onScroll === "function") motion.onScroll(parallax);
    else {
        let scrollFrame = 0;
        window.addEventListener("scroll", () => {
            if (scrollFrame) return;
            scrollFrame = requestAnimationFrame(() => {
                scrollFrame = 0;
                parallax();
            });
        }, { passive: true });
    }

    function supportsWebGL() {
        try {
            const probe = document.createElement("canvas");
            const context = probe.getContext("webgl2") || probe.getContext("webgl");
            if (!context) return false;
            context.getExtension("WEBGL_lose_context")?.loseContext();
            return true;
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
            const { createGarage } = await import("./garage-scene.js?v=7");
            measure();
            garage = await createGarage(canvas, {
                reducedMotion: reducedMotion.matches,
                onFrame: placePicks,
                onLost: () => {
                    section.classList.replace("is-live", "is-static");
                    stage.classList.remove("is-pointing");
                    if (!tour && !pending) {
                        returning = false;
                        finishReset();
                    }
                },
                onRestored: () => {
                    section.classList.replace("is-static", "is-live");
                }
            });
            garage.setVisible(inView);
            parallax();
            new ResizeObserver(() => {
                measure();
                garage.resize();
            }).observe(stage);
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
        if (!inView) {
            const refocus = returning && wantFocus;
            wantFocus = false;
            resetGarage();
            if (refocus && !returning) focusShowcase();
        } else if (busy && !tour && !pending && !returning) bringBack(false);
    }).observe(section);
}
