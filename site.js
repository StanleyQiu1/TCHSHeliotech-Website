(() => {
    "use strict";

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const clamp = value => Math.min(1, Math.max(0, value));
    const HX = window.HX || null;
    const onScroll = fn => {
        if (HX) return HX.onScroll(fn);
        let queued = 0;
        window.addEventListener("scroll", () => {
            if (queued) return;
            queued = requestAnimationFrame(() => {
                queued = 0;
                fn(window.scrollY);
            });
        }, { passive: true });
        return () => {};
    };
    const measurers = [];
    const onMeasure = fn => {
        measurers.push(fn);
        fn();
    };
    const remeasure = () => {
        measurers.forEach(fn => fn());
    };
    const docTop = el => el.getBoundingClientRect().top + window.scrollY;
    if (HX && HX.ScrollTrigger) {
        HX.ScrollTrigger.addEventListener("refresh", remeasure);
        if (!HX.lenis && document.fonts && document.fonts.ready) document.fonts.ready.then(remeasure);
    } else {
        let resizeFrame = 0;
        let lastWidth = window.innerWidth;
        let lastHeight = window.innerHeight;
        window.addEventListener("resize", () => {
            const width = window.innerWidth;
            const height = window.innerHeight;
            const toolbarOnly = width === lastWidth && Math.abs(height - lastHeight) < 160 && window.matchMedia("(pointer: coarse)").matches;
            if (toolbarOnly || resizeFrame) return;
            lastWidth = width;
            lastHeight = height;
            resizeFrame = requestAnimationFrame(() => {
                resizeFrame = 0;
                remeasure();
            });
        });
        window.addEventListener("load", remeasure, { once: true });
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(remeasure);
    }

    const header = document.querySelector(".site-header");
    const feature = document.querySelector(".hx-feature");

    const currentFile = decodeURIComponent(location.pathname.split("/").pop() || "index.html").toLowerCase();
    document.querySelectorAll("#navigation a, .nav-btn").forEach(link => {
        const target = decodeURIComponent(link.getAttribute("href") || "").split("#")[0].toLowerCase();
        if (target && target === currentFile) link.setAttribute("aria-current", "page");
    });

    document.querySelectorAll(".brighten").forEach(el => {
        const words = el.textContent.trim().split(/\s+/);
        el.innerHTML = words.map((word, index) => `<span class="w" style="--wi:${index}">${word}</span>`).join(" ");
    });

    if (header) {
        const sentinel = document.createElement("div");
        sentinel.setAttribute("aria-hidden", "true");
        sentinel.style.cssText = "position:absolute;top:0;left:0;width:1px;height:24px;pointer-events:none";
        document.body.prepend(sentinel);
        new IntersectionObserver(([entry]) => {
            header.classList.toggle("is-scrolled", !entry.isIntersecting);
        }).observe(sentinel);

        let lastY = window.scrollY;
        let hidden = false;
        onScroll(y => {
            if (Math.abs(y - lastY) <= 6) return;
            const hide = y > lastY && y > window.innerHeight * .6;
            lastY = y;
            if (hide === hidden) return;
            hidden = hide;
            header.classList.toggle("is-hidden", hide);
        });
    }

    const nav = document.querySelector("#navigation");
    const toggle = document.querySelector(".nav-toggle");
    const scrim = document.querySelector(".nav-scrim");
    const main = document.querySelector("main");

    if (header && nav && toggle) {
        const isOpen = () => header.classList.contains("menu-open");
        const setOpen = (open, returnFocus) => {
            header.classList.toggle("menu-open", open);
            document.body.classList.toggle("nav-open", open);
            toggle.setAttribute("aria-expanded", String(open));
            toggle.querySelectorAll(".roll > span").forEach(span => {
                span.textContent = open ? "Close" : "Menu";
            });
            [...document.body.children].forEach(node => {
                if (node === header || node.id === "page-transition" || node.tagName === "SCRIPT") return;
                node.inert = open;
            });
            if (HX) {
                if (open) HX.stop();
                else HX.start();
            }
            if (open) nav.querySelector("a").focus({ preventScroll: true });
            else if (returnFocus) toggle.focus();
        };

        toggle.addEventListener("click", () => setOpen(!isOpen(), false));
        if (scrim) scrim.addEventListener("click", () => setOpen(false, false));
        nav.addEventListener("click", event => {
            if (event.target.closest("a")) setOpen(false, false);
        });
        document.addEventListener("keydown", event => {
            if (event.key === "Escape" && isOpen()) setOpen(false, true);
        });
    }

    document.addEventListener("click", event => {
        if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        const link = event.target.closest && event.target.closest("a[href*='#']");
        if (!link || link.target === "_blank") return;
        let url;
        try {
            url = new URL(link.href, location.href);
        } catch (error) {
            return;
        }
        if (url.origin !== location.origin || url.pathname !== location.pathname || !url.hash) return;
        const id = decodeURIComponent(url.hash.slice(1));
        const top = id === "main" || id === "top";
        const target = top ? document.body : document.getElementById(id);
        if (!target) return;
        event.preventDefault();
        event.stopPropagation();
        if (HX) HX.start();
        const focus = () => {
            const node = top ? document.getElementById("main") || target : target;
            if (!node.hasAttribute("tabindex") && !node.matches("a, button, input, select, textarea")) node.setAttribute("tabindex", "-1");
            node.focus({ preventScroll: true });
        };
        if (HX && HX.lenis) {
            HX.scrollTo(top ? 0 : target, {
                offset: 0,
                duration: 1.4,
                easing: t => 1 - Math.pow(1 - t, 4),
                onComplete: focus
            });
        } else {
            if (top) window.scrollTo(0, 0);
            else target.scrollIntoView();
            focus();
        }
        if (history.replaceState) history.replaceState(null, "", url.hash);
    });

    const hero = document.querySelector(".hx-hero");
    if (hero && !reducedMotion) {
        const media = hero.querySelector(".hx-hero-media");
        const inner = hero.querySelector(".hx-hero-inner");
        const shade = hero.querySelector(".hx-hero-shade");
        const title = hero.querySelector(".hx-hero-title");
        const foot = hero.querySelector(".hx-hero-foot");
        const stick = hero.querySelector(".hx-hero-stick");
        const glyphs = [...hero.querySelectorAll(".hx-hero-type path")];
        const order = glyphs.map((glyph, i) => ({ glyph, key: Math.sin(i * 12.9898) * 43758.5453 % 1, shown: -1 }))
            .sort((a, b) => Math.abs(a.key) - Math.abs(b.key));
        order.forEach((item, i) => {
            item.start = .06 + (i / Math.max(1, order.length - 1)) * .4;
        });
        let top = 0;
        let travel = 1;
        let height = 1;
        let last = -1;
        let live = false;
        const fixed = n => n.toFixed(4);
        const render = y => {
            const x = clamp((y - top) / travel);
            const inView = y < top + travel + height;
            if (inView !== live) {
                live = inView;
                hero.classList.toggle("is-live", live);
            }
            if (x === last) return;
            last = x;
            const sv = x * (2 - x);
            const sx = 1 - .25 * sv;
            const sy = 1 - .23 * sv;
            const tx = -.5 * sv;
            const ty = -6.5 * sv;
            media.style.transform = `rotate(${fixed(-1.6 * sv)}deg) scale(${fixed(1 - .05 * sv)}) translate(${fixed(tx)}%, ${fixed(ty)}%) scale(${fixed(sx)}, ${fixed(sy)})`;
            inner.style.transform = `scale(${fixed(1 / sx)}, ${fixed(1 / sy)}) translate(${fixed(-tx)}%, ${fixed(-ty)}%) scale(${fixed(1.12 - .1 * sv)})`;
            shade.style.opacity = fixed(1 - .5 * sv);
            title.style.transform = `translate3d(0, ${(-.04 * sv * height).toFixed(2)}px, 0) rotate(${fixed(-1.6 * sv)}deg) scale(${fixed(1 - .1 * sv)})`;
            if (foot) foot.style.opacity = fixed(clamp(1 - sv * 3));
            order.forEach(item => {
                const o = Math.round(clamp(1 - (x - item.start) / .05) * 1000) / 1000;
                if (o === item.shown) return;
                item.shown = o;
                item.glyph.style.opacity = String(o);
            });
        };
        onMeasure(() => {
            height = stick.offsetHeight || window.innerHeight;
            top = docTop(hero);
            travel = Math.max(1, hero.offsetHeight - height);
            last = -1;
            render(window.scrollY);
        });
        onScroll(render);
    }

    const podium = document.querySelector(".hx-podium");
    if (podium) {
        const gsap = window.gsap || null;
        const ScrollTrigger = window.ScrollTrigger || null;
        const PLACE_WORDS = ["First place", "Second place", "Third place"];
        const items = [...podium.querySelectorAll(".hx-podium-data li")].map(li => ({
            year: li.dataset.year,
            division: li.dataset.division,
            place: PLACE_WORDS[(Number(li.dataset.place) || 1) - 1] || ""
        }));
        const counts = items.map((item, index) => String(index + 1).padStart(2, "0"));

        const PITCH = 160;
        const MAX_LAG = 0.25;
        const runs = values => {
            const strip = [];
            const at = values.map(value => {
                if (strip[strip.length - 1] !== value) strip.push(value);
                return strip.length - 1;
            });
            return { strip, at };
        };
        const makeDrum = (entries, { spread = 0, finish = false } = {}) => {
            const chars = entries.flatMap((els, i) => els.map((el, k) => ({ el, i, delay: els.length > 1 ? (spread * k) / (els.length - 1) : 0, y: NaN })));
            const wrappers = entries.map(els => els[0] && els[0].closest(".hx-layer"));
            const state = { p: 0 };
            const trail = [];
            let target = 0;
            let tween = null;
            let pending = null;
            let motion = null;
            let ticking = false;
            const clock = () => performance.now() / 1000;
            const lagged = t => {
                for (let n = trail.length - 1; n >= 0; n--) {
                    if (trail[n].t > t) continue;
                    const a = trail[n];
                    const b = trail[n + 1];
                    return b ? a.p + ((b.p - a.p) * (t - a.t)) / (b.t - a.t) : a.p;
                }
                return trail.length ? trail[0].p : state.p;
            };
            const write = () => {
                const t = clock();
                trail.push({ t, p: state.p });
                while (trail.length > 2 && trail[1].t < t - spread - 0.1) trail.shift();
                let settled = !(tween && tween.isActive()) && !(tween && tween.progress() < 1);
                for (const c of chars) {
                    const behind = spread ? lagged(t - c.delay) - state.p : 0;
                    const q = state.p + Math.max(-MAX_LAG, Math.min(MAX_LAG, behind));
                    if (Math.abs(q - state.p) > 1e-4) settled = false;
                    const y = Math.round((c.i - q) * PITCH * 100) / 100;
                    if (y !== c.y) {
                        c.y = y;
                        c.el.style.transform = `translate3d(0, ${y}%, 0)`;
                    }
                }
                if (settled) stop();
            };
            const stop = () => {
                if (!ticking) return;
                ticking = false;
                gsap.ticker.remove(write);
                trail.length = 0;
            };
            const start = () => {
                if (ticking) return;
                ticking = true;
                trail.length = 0;
                gsap.ticker.add(write);
            };
            const velocity = () => {
                if (!tween || !motion || !tween.isActive()) return 0;
                const u = tween.progress();
                return (motion.distance * (motion.slope * (3 * u * u - 4 * u + 1) + 6 * u - 6 * u * u)) / motion.duration;
            };
            const fade = next => wrappers.forEach((wrapper, i) => {
                if (wrapper) gsap.to(wrapper, { autoAlpha: i === next ? 1 : 0, duration: 0.2, ease: "power1.out", overwrite: true });
            });
            const drop = () => {
                if (pending) pending.kill();
                pending = null;
            };
            const jump = next => {
                drop();
                if (tween) tween.kill();
                tween = null;
                if (gsap) stop();
                state.p = next;
                for (const c of chars) c.y = NaN;
                write();
            };
            const roll = (next, delay) => {
                const moving = tween && tween.isActive();
                const v = velocity();
                if (tween) tween.kill();
                const distance = next - state.p;
                const duration = Math.min(0.92, 0.62 + 0.1 * Math.max(0, Math.abs(distance) - 1));
                const slope = Math.abs(distance) < 1e-6 ? 0 : Math.max(-3, Math.min(3, (v * duration) / distance));
                motion = { distance, duration, slope };
                const ease = u => slope * (u * u * u - 2 * u * u + u) + 3 * u * u - 2 * u * u * u;
                tween = gsap.to(state, { p: next, duration, delay: moving ? 0 : delay, ease });
                start();
            };
            const go = (next, delay = 0, instant = false) => {
                if (next === target || !entries[next]) return false;
                target = next;
                if (gsap) drop();
                if (!gsap || instant) {
                    jump(next);
                    if (gsap && reducedMotion) wrappers.forEach((wrapper, i) => wrapper && gsap.set(wrapper, { autoAlpha: i === next ? 1 : 0 }));
                    return true;
                }
                if (reducedMotion) {
                    fade(next);
                    return true;
                }
                if (finish && tween && tween.isActive()) {
                    const remaining = Math.max(0, tween.duration() - tween.time());
                    pending = gsap.delayedCall(Math.max(remaining, delay), () => {
                        pending = null;
                        roll(next, 0);
                    });
                    return true;
                }
                roll(next, delay);
                return true;
            };
            if (gsap && reducedMotion) {
                chars.forEach(c => { c.el.style.transform = "translate3d(0, 0, 0)"; });
                wrappers.forEach((wrapper, i) => wrapper && gsap.set(wrapper, { autoAlpha: i === 0 ? 1 : 0 }));
                return go;
            }
            write();
            return go;
        };

        const digitWidth = digit => {
            const symbol = document.getElementById(`hx-digit-${digit}`);
            return symbol ? Number(symbol.dataset.w) / 1000 : 0.94;
        };
        const glyph = digit => `<span class="hx-odo-g hx-layer"><svg class="hx-glyph" viewBox="0 -700 ${Math.round(digitWidth(digit) * 1000)} 720" style="width:${digitWidth(digit).toFixed(3)}em" aria-hidden="true" focusable="false"><use href="#hx-digit-${digit}"></use></svg></span>`;
        const makeOdometer = (el, values) => {
            if (!el) return () => {};
            const length = Math.max(...values.map(value => value.length));
            const slots = Array.from({ length }, (_, i) => runs(values.map(value => value[i])));
            el.innerHTML = slots.map(slot => `<span class="hx-odo" style="width:${Math.max(...slot.strip.map(digitWidth)).toFixed(3)}em">${slot.strip.map(glyph).join("")}</span>`).join("");
            const drums = [...el.children].map(slot => makeDrum([...slot.children].map(child => [child])));
            return (step, instant) => {
                let order = 0;
                drums.forEach((drum, i) => {
                    if (drum(slots[i].at[step], order * 0.06, instant)) order += 1;
                });
                el.dataset.value = values[step];
            };
        };
        const makeLine = (el, labels, { finish = false } = {}) => {
            if (!el) return () => {};
            const { strip, at } = runs(labels);
            el.innerHTML = `<span class="hx-layers">${strip.map(label => `<span class="hx-layer">${label.split(" ").map(word => `<span class="hx-word">${[...word].map(char => `<span class="hx-char">${char}</span>`).join("")}</span>`).join(" ")}</span>`).join("")}</span>`;
            const drum = makeDrum([...el.querySelectorAll(".hx-layer")].map(layer => [...layer.querySelectorAll(".hx-char")]), { spread: 0.09, finish });
            return (step, delay, instant) => drum(at[step], delay, instant);
        };

        const year = makeOdometer(podium.querySelector(".hx-podium-year"), items.map(item => item.year));
        const counter = makeOdometer(podium.querySelector(".hx-podium-now"), counts);
        const division = makeLine(podium.querySelector(".hx-podium-div"), items.map(item => item.division));
        const place = makeLine(podium.querySelector(".hx-podium-place"), items.map(item => item.place), { finish: true });
        const bar = podium.querySelector(".hx-podium-foot .hx-reel-bar span");
        const setBar = gsap && bar ? gsap.quickSetter(bar, "scaleX") : value => { if (bar) bar.style.transform = `scaleX(${value})`; };

        const bound = (value, low, high) => Math.min(high, Math.max(low, value));
        const EDGE = 0.2;
        const SMOOTH = 0.2;
        const last = items.length - 1;
        let scene = null;
        let active = -1;
        let placed = -1;
        const showStep = (index, instant) => {
            active = index;
            year(index, instant);
            counter(index, instant);
            division(index, 0, instant);
            podium.dataset.step = String(index);
        };
        const showPlace = (index, instant) => {
            placed = index;
            place(index, 0.04, instant);
        };
        const apply = (position, instant) => {
            const clamped = bound(position, 0, Math.max(0, last));
            const k = Math.min(Math.max(0, last - 1), Math.floor(clamped));
            const t = last > 0 ? clamp((clamped - k - EDGE) / (1 - 2 * EDGE)) : 0;
            const next = Math.min(last, k + 1);
            const stepWant = t > (active === next ? 0.46 : 0.54) ? next : k;
            const placeWant = reducedMotion ? stepWant : t > 0.72 ? next : t < 0.28 ? k : placed === k || placed === next ? placed : stepWant;
            setBar((clamped / Math.max(1, last)) * 0.98 + 0.02);
            if (stepWant !== active) {
                showStep(stepWant, instant || active < 0);
                if (scene && reducedMotion) scene.show(stepWant);
            }
            if (placeWant !== placed) showPlace(placeWant, instant || placed < 0);
            if (scene && !reducedMotion) scene.scrub(clamped);
        };
        const follower = { value: 0, speed: 0, target: 0, at: 0, running: false };
        const settleAt = 0.0004;
        const chase = () => {
            const now = performance.now() / 1000;
            const dt = Math.min(0.05, Math.max(0.001, now - follower.at));
            follower.at = now;
            const omega = 2 / SMOOTH;
            const x = omega * dt;
            const decay = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
            const gap = follower.value - follower.target;
            const carry = (follower.speed + omega * gap) * dt;
            follower.speed = (follower.speed - omega * carry) * decay;
            follower.value = follower.target + (gap + carry) * decay;
            if (Math.abs(follower.value - follower.target) < settleAt && Math.abs(follower.speed) < 0.005) {
                follower.value = follower.target;
                follower.speed = 0;
                follower.running = false;
                if (gsap) gsap.ticker.remove(chase);
            }
            apply(follower.value, false);
        };
        const follow = (target, instant) => {
            follower.target = bound(target, 0, Math.max(0, last));
            if (instant || reducedMotion || !gsap) {
                follower.value = follower.target;
                follower.speed = 0;
                apply(follower.value, instant);
                return;
            }
            if (follower.running) return;
            follower.running = true;
            follower.at = performance.now() / 1000;
            gsap.ticker.add(chase);
        };
        const setProgress = (progress, instant) => follow(progress * items.length - 0.5, instant || active < 0);
        if (items.length) {
            if (gsap && ScrollTrigger) {
                const trigger = ScrollTrigger.create({
                    trigger: podium,
                    start: "top top",
                    end: "bottom bottom",
                    onUpdate: self => setProgress(self.progress),
                    onRefresh: self => setProgress(self.progress, true)
                });
                setProgress(trigger.progress, true);
            } else {
                const layout = { top: 0, span: 0 };
                const progressAt = y => setProgress(layout.span > 0 ? clamp((y - layout.top) / layout.span) : 0);
                onMeasure(() => {
                    layout.top = docTop(podium);
                    layout.span = podium.offsetHeight - window.innerHeight;
                    progressAt(window.scrollY);
                });
                onScroll(progressAt);
            }
        }

        const loadScene = () => {
            if (window.performance && performance.mark) performance.mark("podium-mount");
            return import("./js/podium.js?v=9")
                .then(module => module.mountPodium(podium, { gsap, reduced: reducedMotion, edge: EDGE }))
                .then(mounted => {
                    scene = mounted;
                    if (!scene) podium.classList.add("no-webgl");
                    else if (reducedMotion) scene.show(Math.max(0, active), true);
                    else scene.scrub(follower.value);
                })
                .catch(() => podium.classList.add("no-webgl"));
        };
        const whenIdle = () => {
            if ("requestIdleCallback" in window) window.requestIdleCallback(loadScene, { timeout: 1500 });
            else window.setTimeout(loadScene, 600);
        };
        if (document.readyState === "complete") whenIdle();
        else window.addEventListener("load", whenIdle, { once: true });
    }

    const blinkTargets = reducedMotion ? [] : [...document.querySelectorAll("[data-blink]")];
    blinkTargets.forEach(el => {
        const words = el.textContent.trim().split(/\s+/);
        el.innerHTML = words.map((word, index) => `<span class="gw" style="--gd:${Math.min(index * 18, 520)}ms">${word}</span>`).join(" ");
        el.classList.add("is-split");
    });

    const freeBlinks = blinkTargets.filter(el => !el.closest(".hx-feature"));
    if (freeBlinks.length && "IntersectionObserver" in window) {
        const blinkObserver = new IntersectionObserver(entries => {
            entries.forEach(entry => {
                if (!entry.isIntersecting) return;
                entry.target.classList.add("is-in");
                blinkObserver.unobserve(entry.target);
            });
        }, { threshold: .2, rootMargin: "0px 0px -10% 0px" });
        freeBlinks.forEach(el => blinkObserver.observe(el));
    } else {
        freeBlinks.forEach(el => el.classList.add("is-in"));
    }

    if (feature) {
        const slides = [...feature.querySelectorAll(".hx-slide")];
        const shots = [...feature.querySelectorAll(".hx-feature-shot")];
        const media = feature.querySelector(".hx-feature-media");
        const inner = feature.querySelector(".hx-feature-inner");
        const shade = feature.querySelector(".hx-feature-shade");
        const bar = feature.querySelector(".hx-feature-progress");
        const fill = bar && bar.querySelector("span");
        const stick = feature.querySelector(".hx-feature-stick");
        let active = -1;
        let grown = false;
        let top = 0;
        let lead = 1;
        let travel = 1;
        let height = 1;
        let lastG = -1;
        let lastP = -1;
        let live = false;
        const show = () => {
            slides.forEach((slide, i) => {
                const on = i === active;
                slide.classList.toggle("is-active", on);
                slide.querySelectorAll("[data-blink]").forEach(el => el.classList.toggle("is-in", on && grown));
            });
            shots.forEach((shot, i) => shot.classList.toggle("is-active", i <= active));
        };
        const render = y => {
            const inView = y > top - lead - height && y < top + travel + height;
            if (inView !== live) {
                live = inView;
                feature.classList.toggle("is-live", live);
            }
            const x = reducedMotion ? 1 : clamp((y - top + lead) / lead);
            const g = Math.round(x * x * (3 - 2 * x) * 10000) / 10000;
            if (g !== lastG) {
                lastG = g;
                const gv = 1 - g;
                const s = .9 + .1 * g;
                const cx = 1 - .2 * gv;
                const cy = 1 - .3 * gv;
                media.style.transform = `scale(${(s * cx).toFixed(4)}, ${(s * cy).toFixed(4)})`;
                inner.style.transform = `scale(${(1 / cx).toFixed(4)}, ${(1 / cy).toFixed(4)})`;
                shade.style.opacity = g.toFixed(4);
                if (bar) bar.style.opacity = g.toFixed(4);
            }
            const progress = Math.round(clamp((y - top) / travel) * 10000) / 10000;
            if (progress !== lastP) {
                lastP = progress;
                if (fill) fill.style.transform = `scaleY(${progress.toFixed(4)})`;
            }
            const index = Math.min(slides.length - 1, Math.floor(progress * slides.length));
            const isGrown = grown ? g > .6 : g > .9;
            if (index === active && isGrown === grown) return;
            active = index;
            grown = isGrown;
            feature.classList.toggle("is-grown", grown);
            show();
        };
        onMeasure(() => {
            height = stick.offsetHeight || window.innerHeight;
            top = docTop(feature);
            lead = height * .75;
            travel = Math.max(1, feature.offsetHeight - height);
            lastG = -1;
            lastP = -1;
            render(window.scrollY);
        });
        onScroll(render);
    }

    const footer = document.querySelector(".site-footer");
    if (footer) {
        const root = document.documentElement;
        const fitFooter = () => {
            const height = footer.offsetHeight;
            root.style.setProperty("--footer-h", `${height}px`);
            root.classList.toggle("has-footer-reveal", height <= window.innerHeight * .92);
        };
        fitFooter();
        window.addEventListener("resize", fitFooter);
        if ("ResizeObserver" in window) new ResizeObserver(fitFooter).observe(footer);
    }

    const pageTitles = reducedMotion ? [] : [...document.querySelectorAll(".pg-title")];
    pageTitles.forEach(title => {
        const glyphs = [...title.querySelectorAll(".pg-type path")];
        glyphs.forEach((glyph, i) => {
            const key = Math.abs(Math.sin((i + 1) * 78.233) * 43758.5453) % 1;
            glyph.style.setProperty("--gd", `${Math.round(key * 420)}ms`);
        });
        title.classList.add("is-armed");
        requestAnimationFrame(() => requestAnimationFrame(() => title.classList.add("is-in")));
    });

    const covers = reducedMotion ? [] : [...document.querySelectorAll(".pg-cover")];
    if (covers.length) {
        const growCovers = () => {
            const vh = window.innerHeight;
            covers.forEach(cover => {
                const top = cover.getBoundingClientRect().top;
                const g = clamp((vh - top) / (vh * .75));
                cover.style.setProperty("--g", (g * g * (3 - 2 * g)).toFixed(4));
            });
        };
        onScroll(growCovers);
        window.addEventListener("resize", growCovers);
        growCovers();
    }

    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    document.querySelectorAll(".pg-index").forEach(list => {
        if (!finePointer || reducedMotion) return;
        const float = document.createElement("div");
        float.className = "pg-index-float";
        float.setAttribute("aria-hidden", "true");
        list.append(float);
        const rows = [...list.querySelectorAll(".pg-index-row")];
        let x = 0;
        let y = 0;
        let fx = 0;
        let fy = 0;
        let raf = 0;
        let active = null;
        const follow = () => {
            fx += (x - fx) * .18;
            fy += (y - fy) * .18;
            float.style.transform = `translate3d(${fx.toFixed(1)}px, ${fy.toFixed(1)}px, 0)`;
            raf = Math.abs(x - fx) + Math.abs(y - fy) > .5 ? requestAnimationFrame(follow) : 0;
        };
        const move = event => {
            const rect = list.getBoundingClientRect();
            x = event.clientX - rect.left;
            y = event.clientY - rect.top;
            if (!raf) raf = requestAnimationFrame(follow);
        };
        rows.forEach(row => {
            const image = row.querySelector(".pg-index-img");
            if (!image) return;
            row.addEventListener("pointerenter", event => {
                const rect = list.getBoundingClientRect();
                if (!active) {
                    fx = x = event.clientX - rect.left;
                    fy = y = event.clientY - rect.top;
                    float.style.transform = `translate3d(${fx}px, ${fy}px, 0)`;
                }
                active = row;
                float.style.setProperty("--img", `url("${image.currentSrc || image.src}")`);
                float.classList.remove("is-swap");
                void float.offsetWidth;
                float.classList.add("is-on", "is-swap");
            });
        });
        list.addEventListener("pointermove", move);
        list.addEventListener("pointerleave", () => {
            active = null;
            float.classList.remove("is-on");
        });
    });

    document.querySelectorAll(".pg-stack").forEach(stack => {
        if (reducedMotion) return;
        const stick = stack.querySelector(".pg-stack-stick");
        const track = stack.querySelector(".pg-stack-track");
        const cards = [...stack.querySelectorAll(".pg-stack-card")];
        if (!stick || !track || !cards.length) return;
        stack.classList.add("is-ready");
        let slots = [];
        let center = { x: 0, y: 0 };
        const tilt = cards.map((card, i) => (i % 2 ? 1 : -1) * (3 + (i * 7 % 5)));
        const measure = () => {
            stack.classList.remove("is-live");
            track.style.height = "";
            cards.forEach(card => {
                ["transform", "width", "height", "z-index", "--cap-h"].forEach(prop => card.style.removeProperty(prop));
            });
            const edge = stick.getBoundingClientRect();
            const base = { left: edge.left + stick.clientLeft, top: edge.top + stick.clientTop };
            slots = cards.map(card => {
                const r = card.getBoundingClientRect();
                const cap = card.querySelector(".pg-stack-cap");
                return { x: r.left - base.left, y: r.top - base.top, w: r.width, h: r.height, cap: cap ? cap.getBoundingClientRect().height : 0 };
            });
            const box = track.getBoundingClientRect();
            center = { x: box.left - base.left + box.width / 2, y: box.top - base.top + box.height / 2 };
            track.style.height = `${box.height}px`;
            stack.classList.add("is-live");
            cards.forEach((card, i) => {
                card.style.width = `${slots[i].w}px`;
                card.style.height = `${slots[i].h}px`;
                card.style.setProperty("--cap-h", `${slots[i].cap}px`);
            });
            render();
        };
        const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
        const liftMax = parseFloat(getComputedStyle(stack).getPropertyValue("--lift-max")) || 2.2;
        const render = () => {
            const rect = stack.getBoundingClientRect();
            const travel = rect.height - window.innerHeight;
            const p = travel > 0 ? clamp(-rect.top / travel) : 1;
            const n = cards.length;
            const stagger = Math.min(.025, .1 / Math.max(1, n - 1));
            const lift = Math.min(liftMax, Math.max(1, (stick.clientHeight * .5) / (slots[0] ? slots[0].h : 1)));
            cards.forEach((card, i) => {
                const s = slots[i];
                const drop = i === 0 ? 1 : clamp((p - (i - 1) * (.5 / n)) / (.5 / n + .08));
                const spread = ease(clamp((p - .55 - i * stagger) / .35));
                const sx = center.x - s.w / 2;
                const sy = center.y - s.h / 2;
                const x = sx + (s.x - sx) * spread;
                const y = sy + (s.y - sy) * spread + (1 - ease(drop)) * window.innerHeight * .9;
                const r = tilt[i] * (1 - spread);
                const grow = 1 + (lift - 1) * (1 - spread);
                card.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${r.toFixed(2)}deg) scale(${grow.toFixed(3)})`;
                card.style.zIndex = String(i + 1);
                card.classList.toggle("is-dealt", spread > .98);
            });
        };
        onScroll(render);
        window.addEventListener("resize", measure);
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
        window.addEventListener("load", measure);
        measure();
    });

    const revealTargets = document.querySelectorAll(".reveal-lines, .fade-up, .brighten");

    if (reducedMotion || !("IntersectionObserver" in window)) {
        revealTargets.forEach(el => el.classList.add("is-in"));
        return;
    }

    const observer = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            if (!entry.isIntersecting) return;
            entry.target.classList.add("is-in");
            observer.unobserve(entry.target);
        });
    }, { threshold: .25, rootMargin: "0px 0px -8% 0px" });

    revealTargets.forEach(el => observer.observe(el));
})();
