const section = document.querySelector("#garage");

if (section) {
    const stage = section.querySelector(".garage-stage");
    const canvas = section.querySelector(".garage-canvas");
    const status = section.querySelector(".garage-status");
    const picks = [...section.querySelectorAll(".garage-pick")];
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
    const GLIDE = 2250;
    const CLEAR_AT = 0.7;
    const CLEAR_CEILING = 2500;
    const TAKEOVER = 4;
    const NUDGE = 8;
    const STREAM_GAP = 150;
    const narrow = window.matchMedia("(max-width: 720px)");
    const POSTERS = {
        wide: { aspect: 1600 / 680, cars: { cruiser: [0.1, 0.42, 0.4, 0.79], classified: [0.61, 0.48, 0.9, 0.8] } },
        narrow: { aspect: 390 / 440, cars: { cruiser: [0.06, 0.44, 0.42, 0.66], classified: [0.58, 0.49, 0.96, 0.67] } }
    };
    const STOP_KEYS = new Set(["Escape", " ", "Spacebar", "PageUp", "PageDown", "Home", "End", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);
    const motion = window.HX || null;
    const smooth = () => (motion && motion.lenis) || null;

    let showcase = null;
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
    const pickSize = new Map();
    const EDGE = 12;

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
        picks.forEach(pick => pickSize.set(pick, { width: pick.offsetWidth, height: pick.offsetHeight }));
    }

    function placePicks(anchors) {
        let y = 0;
        const placed = anchors.map(anchor => {
            const pick = picks.find(item => item.dataset.car === anchor.id);
            if (!pick) return null;
            const size = pickSize.get(pick) || { width: 0, height: 0 };
            y = Math.max(y, clamp(anchor.y * box.height, EDGE, Math.max(EDGE, box.height - size.height - EDGE)));
            return { anchor, pick, size };
        });
        placed.forEach(item => {
            if (!item) return;
            const { anchor, pick, size } = item;
            const half = size.width / 2 + EDGE;
            const x = clamp(anchor.x * box.width, half, Math.max(half, box.width - half));
            const top = Math.min(y, Math.max(EDGE, box.height - size.height - EDGE));
            pick.style.setProperty("--px", `${x.toFixed(1)}px`);
            pick.style.setProperty("--py", `${top.toFixed(1)}px`);
            if (pick.classList.contains("is-gone") !== anchor.gone) pick.classList.toggle("is-gone", anchor.gone);
        });
    }

    function cancelInput(event) {
        if (!tour && !pending && (event.type === "pointerdown" || event.type === "touchstart")) return;
        if (event.type === "keydown") {
            if (event.ctrlKey || event.altKey || event.metaKey || !STOP_KEYS.has(event.key)) return;
        }
        stopTour();
    }

    const wheel = { at: -Infinity, floor: 0, push: 0, coasting: false };

    function filterWheel(event) {
        const size = Math.abs(event.deltaY) * (event.deltaMode ? 16 : 1);
        const fresh = event.timeStamp - wheel.at > STREAM_GAP;
        if (fresh) {
            wheel.coasting = false;
            wheel.floor = size;
            wheel.push = 0;
        } else if (wheel.coasting && size > wheel.floor * 2 + 3) {
            wheel.coasting = false;
            wheel.push = 0;
        }
        wheel.at = event.timeStamp;
        wheel.floor = Math.min(wheel.floor, size);
        wheel.push += size;
        if ((tour || pending) && !event.ctrlKey && (wheel.coasting || wheel.push < NUDGE)) {
            event.preventDefault();
            event.stopImmediatePropagation();
        }
    }

    if (smooth()) window.addEventListener("wheel", filterWheel, { capture: true, passive: false });

    function holdStill() {
        smooth()?.reset();
        wheel.coasting = performance.now() - wheel.at < STREAM_GAP;
        wheel.push = 0;
    }

    function listenForCancel(active) {
        ["wheel", "touchstart", "keydown", "pointerdown"].forEach(type => {
            if (active) window.addEventListener(type, cancelInput, { capture: true, passive: true });
            else window.removeEventListener(type, cancelInput, true);
        });
    }

    function syncSmooth() {
        const lenis = smooth();
        if (lenis && lenis.isScrolling !== "smooth") lenis.reset();
    }

    function stopTour(moveFocus) {
        if (!tour && !pending) return;
        const hadFocus = moveFocus === true;
        clearTimeout(pending);
        pending = 0;
        cancelAnimationFrame(tour);
        tour = 0;
        lastTop = null;
        section.classList.remove("is-touring", "is-departing");
        listenForCancel(false);
        syncSmooth();
        settle(hadFocus);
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
        setPicksInert(true);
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

    function landing(showcaseTop) {
        const travel = Math.max(1, showcase.offsetHeight - window.innerHeight);
        const first = [...showcase.querySelectorAll("[data-model-step]")]
            .map(step => ({ start: Number(step.dataset.start), end: Number(step.dataset.end) }))
            .filter(step => Number.isFinite(step.start) && Number.isFinite(step.end) && step.end > step.start)
            .sort((x, y) => x.start - y.start)[0];
        return first ? showcaseTop + ((first.start + first.end) / 2 - (first.end - first.start) * 0.15) * travel : showcaseTop;
    }

    function runTour() {
        if (!showcase) return;
        const showcaseTop = documentTop(showcase);
        if (reducedMotion.matches) {
            scrollToY(showcaseTop);
            focusShowcase();
            return;
        }
        const from = window.scrollY;
        const to = landing(showcaseTop);
        let began = 0;
        section.classList.add("is-touring");
        listenForCancel(true);
        lastTop = window.scrollY;
        const frame = now => {
            if (tookOver()) {
                stopTour();
                return;
            }
            if (!began) began = now;
            const t = clamp((now - began) / GLIDE);
            scrollToY(from + (to - from) * easeInOut(t));
            lastTop = window.scrollY;
            if (t < 1) tour = requestAnimationFrame(frame);
            else finishTour();
        };
        tour = requestAnimationFrame(frame);
    }

    function finishTour() {
        tour = 0;
        lastTop = null;
        section.classList.remove("is-touring");
        listenForCancel(false);
        syncSmooth();
        const keep = focusIsFree();
        settle(false);
        if (keep) focusShowcase();
    }

    function focusIsFree() {
        const active = document.activeElement;
        if (!active || active === document.body || active === document.documentElement) return true;
        if (section.contains(active)) return true;
        return active.matches(".page-inner, main");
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
    }

    function choose(id) {
        if (busy && !returning) return;
        busy = true;
        returning = false;
        wantFocus = false;
        openWalk(id);
        holdStill();
        aim(id);
        section.dataset.picked = id;
        markHover(null);
        setPicksInert(true);
        if (garage && !reducedMotion.matches) {
            announce(`${nameOf(id)} is driving out, then the page moves to its walkthrough. Scroll to explore it.`);
            pickedAt = window.scrollY;
            const go = () => {
                if (!pending) return;
                clearTimeout(pending);
                pending = 0;
                section.classList.remove("is-departing");
                if (Math.abs(window.scrollY - pickedAt) > TAKEOVER) {
                    listenForCancel(false);
                    settle(false);
                    return;
                }
                runTour();
            };
            listenForCancel(true);
            section.classList.add("is-departing");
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

    function pickPoster(clientX, clientY) {
        const rect = stage.getBoundingClientRect();
        const { aspect, cars } = narrow.matches ? POSTERS.narrow : POSTERS.wide;
        const width = Math.max(rect.width, rect.height * aspect);
        const x = 0.5 + (clientX - rect.left - rect.width / 2) / width;
        const y = 0.5 + (clientY - rect.top - rect.height / 2) / (width / aspect);
        return Object.keys(cars).find(id => {
            const [left, top, right, bottom] = cars[id];
            return x >= left && x <= right && y >= top && y <= bottom;
        });
    }

    stage.addEventListener("click", event => {
        if (event.target.closest("button")) return;
        const live = garage && section.classList.contains("is-live");
        const id = (live ? garage.pick : pickPoster)(event.clientX, event.clientY);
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

    const net = window.HXNet || null;
    const BUILD_LIMIT = 25000;
    let degraded = false;
    let loadButton = null;
    let stopMonitor = null;
    let pendingBuild = null;

    function fallToStatic() {
        section.classList.replace("is-live", "is-static");
        stage.classList.remove("is-pointing");
        if (!tour && !pending) {
            returning = false;
            finishReset();
        }
    }

    function offerLive(label) {
        if (!loadButton) {
            loadButton = document.createElement("button");
            loadButton.type = "button";
            loadButton.className = "garage-load";
            loadButton.addEventListener("click", () => {
                loadButton.disabled = true;
                loadButton.textContent = "Loading";
                section.classList.remove("is-lite");
                degraded = false;
                if (garage) {
                    loadButton.hidden = true;
                    section.classList.replace("is-static", "is-live");
                    garage.setVisible(inView);
                    watchFrames();
                } else {
                    section.classList.remove("is-static");
                    boot(true);
                }
            });
            stage.append(loadButton);
        }
        loadButton.textContent = label;
        loadButton.disabled = false;
        loadButton.hidden = false;
        section.classList.add("is-lite");
    }

    function watchFrames() {
        if (!net || stopMonitor) return;
        stopMonitor = net.monitor(() => inView && !busy && !degraded && Boolean(garage), () => {
            stopMonitor = null;
            degrade();
        });
    }

    function degrade() {
        degraded = true;
        garage.setVisible(false);
        fallToStatic();
        offerLive("Load interactive garage");
    }

    async function boot(forced = false) {
        if (!supportsWebGL()) {
            section.classList.add("is-static");
            return;
        }
        if (net && !forced) {
            if (!net.lite) await Promise.all([net.settled(1500), calm()]);
            if (net.lite) {
                section.classList.add("is-static");
                offerLive("Load interactive garage");
                return;
            }
        } else if (!forced) await calm();
        section.classList.add("is-loading");
        const building = pendingBuild || (async () => {
            const { createGarage } = await import("./garage-scene.js?v=12");
            measure();
            return createGarage(canvas, {
                reducedMotion: reducedMotion.matches,
                onFrame: placePicks,
                onLost: fallToStatic,
                onRestored: () => {
                    if (!degraded) section.classList.replace("is-static", "is-live");
                }
            });
        })();
        pendingBuild = building;
        building.catch(() => { pendingBuild = null; });
        try {
            garage = net ? await net.timeout(building, BUILD_LIMIT, "garage") : await building;
            garage.setVisible(inView);
            parallax();
            placePicks(garage.anchors());
            new ResizeObserver(() => {
                measure();
                garage.resize();
            }).observe(stage);
            section.classList.remove("is-loading");
            section.classList.add("is-live");
            if (loadButton) loadButton.hidden = true;
            if (net && net.lite && !forced) degrade();
            else watchFrames();
        } catch (error) {
            building.then(late => late.setVisible(false), () => {});
            garage = null;
            section.classList.remove("is-loading");
            section.classList.add("is-static");
            if (net) offerLive("Retry interactive garage");
        }
    }

    const WIPE = 560;
    const REVEAL_LIMIT = 4000;
    const IDLE_LIMIT = 1500;
    const overlay = document.querySelector("#page-transition");
    const uncovered = () => !overlay || reducedMotion.matches || overlay.classList.contains("is-revealed") || overlay.style.display === "none";
    const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

    const active = document.prerendering ? new Promise(resolve => document.addEventListener("prerenderingchange", resolve, { once: true })) : Promise.resolve();
    const revealed = active.then(() => uncovered() ? Promise.resolve() : new Promise(resolve => {
        const watch = new MutationObserver(() => {
            if (uncovered()) finish(WIPE);
        });
        const limit = setTimeout(() => finish(0), REVEAL_LIMIT);
        function finish(rest) {
            watch.disconnect();
            clearTimeout(limit);
            wait(rest).then(resolve);
        }
        watch.observe(overlay, { attributes: true, attributeFilter: ["class", "style"] });
    }));

    if (!net || !(net.lite || net.doubt)) {
        const ahead = (rel, href) => {
            const link = document.createElement("link");
            link.rel = rel;
            link.href = href;
            if (rel === "preload") link.as = "fetch";
            link.crossOrigin = "anonymous";
            document.head.append(link);
            return new Promise(resolve => { link.onload = link.onerror = resolve; });
        };
        const first = ["bay", "cruiser", "classified"].map(name => ahead("preload", `models/garage-${name}.glb`));
        first.push(ahead("modulepreload", new URL("./garage-scene.js?v=12", import.meta.url).href));
        Promise.all(first).then(() => {
            if (net && net.lite) return;
            const quiet = path => fetch(path, { priority: "low" }).then(response => response.arrayBuffer()).catch(() => {});
            quiet("js/vendor/viewer-4.4.0.min.js");
            quiet("models/Cruizer Chassis Frame-compressed.compressed.glb").then(() => quiet("models/heliotech-car.glb"));
        });
    }

    function idle() {
        return new Promise(resolve => {
            if ("requestIdleCallback" in window) requestIdleCallback(() => resolve(), { timeout: IDLE_LIMIT });
            else setTimeout(resolve, 200);
        });
    }

    const calm = () => revealed.then(idle);

    const loadWatch = new IntersectionObserver(entries => {
        if (!entries.some(entry => entry.isIntersecting)) return;
        loadWatch.disconnect();
        boot();
    }, { rootMargin: "900px 0px" });
    loadWatch.observe(section);

    new IntersectionObserver(([entry]) => {
        document.documentElement.classList.toggle("garage-near", entry.isIntersecting);
    }, { rootMargin: "25% 0px 0px 0px" }).observe(section);

    new IntersectionObserver(([entry]) => {
        inView = entry.isIntersecting;
        if (garage && !degraded) garage.setVisible(inView);
        if (!inView) {
            const refocus = returning && wantFocus;
            wantFocus = false;
            resetGarage();
            if (refocus && !returning) focusShowcase();
        } else if (busy && !tour && !pending && !returning) bringBack(false);
    }).observe(section);
}
