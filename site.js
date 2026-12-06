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
        const items = [...podium.querySelectorAll(".hx-podium-data li")];
        const head = podium.querySelector(".hx-podium-head");
        const year = podium.querySelector(".hx-podium-year");
        const division = podium.querySelector(".hx-podium-div");
        const place = podium.querySelector(".hx-podium-place");
        const now = podium.querySelector(".hx-podium-now");
        const words = ["First place", "Second place", "Third place"];
        let shown = 0;
        let podiumFrame = 0;
        const track = () => {
            podiumFrame = 0;
            const rect = podium.getBoundingClientRect();
            const travel = rect.height - window.innerHeight;
            const progress = travel > 0 ? clamp(-rect.top / travel) : 0;
            podium.dataset.pp = progress.toFixed(4);
            podium.style.setProperty("--pp", Math.max(.02, progress).toFixed(4));
            const index = Math.min(items.length - 1, Math.round(progress * (items.length - 1)));
            if (index === shown) return;
            shown = index;
            const item = items[index].dataset;
            year.textContent = item.year;
            division.textContent = item.division;
            place.textContent = words[Number(item.place) - 1] || "";
            now.textContent = String(index + 1).padStart(2, "0");
            head.classList.remove("is-swap");
            void head.offsetWidth;
            head.classList.add("is-swap");
        };
        window.addEventListener("scroll", () => {
            if (!podiumFrame) podiumFrame = requestAnimationFrame(track);
        }, { passive: true });
        track();
        if ("IntersectionObserver" in window) {
            const loadPodium = new IntersectionObserver(entries => {
                if (!entries.some(entry => entry.isIntersecting)) return;
                loadPodium.disconnect();
                import("./js/podium.js?v=1").then(module => module.mountPodium(podium)).catch(() => podium.classList.add("no-webgl"));
            }, { rootMargin: "600px 0px" });
            loadPodium.observe(podium);
        }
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

    const crew = document.querySelector(".hx-crew");
    if (crew) {
        const tabs = [...crew.querySelectorAll("[role=tab]")];
        const panels = [...crew.querySelectorAll("[role=tabpanel]")];
        const images = [...crew.querySelectorAll(".hx-crew-media img")];
        const dots = [...crew.querySelectorAll(".hx-dots span")];
        const select = (index, focus) => {
            tabs.forEach((tab, i) => {
                const on = i === index;
                tab.setAttribute("aria-selected", String(on));
                tab.tabIndex = on ? 0 : -1;
                panels[i].hidden = !on;
                panels[i].classList.toggle("is-active", on);
                images[i].classList.toggle("is-active", on);
                dots[i].classList.toggle("is-active", on);
            });
            if (focus) tabs[index].focus();
        };
        tabs.forEach((tab, i) => {
            tab.addEventListener("click", () => select(i, false));
            tab.addEventListener("keydown", event => {
                const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
                if (event.key === "Home" || event.key === "End") {
                    event.preventDefault();
                    select(event.key === "Home" ? 0 : tabs.length - 1, true);
                } else if (step) {
                    event.preventDefault();
                    select((i + step + tabs.length) % tabs.length, true);
                }
            });
        });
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
            const lift = Math.min(liftMax, Math.max(1, (stick.clientHeight * .5) / (slots[0] ? slots[0].h : 1)));
            cards.forEach((card, i) => {
                const s = slots[i];
                const drop = i === 0 ? 1 : clamp((p - (i - 1) * (.5 / n)) / (.5 / n + .08));
                const spread = ease(clamp((p - .55 - i * .025) / .35));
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
