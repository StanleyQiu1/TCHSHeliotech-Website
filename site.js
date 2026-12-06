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
    let resizeFrame = 0;
    window.addEventListener("resize", () => {
        if (resizeFrame) return;
        resizeFrame = requestAnimationFrame(() => {
            resizeFrame = 0;
            remeasure();
        });
    });
    window.addEventListener("load", remeasure, { once: true });
    if (HX && HX.ScrollTrigger) HX.ScrollTrigger.addEventListener("refresh", remeasure);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(remeasure);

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
            if (main) main.inert = open;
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

    const reel = document.querySelector(".hx-reel");
    if (reel && !reducedMotion) {
        const cards = [...reel.querySelectorAll(".hx-reel-card")];
        const now = reel.querySelector(".hx-reel-now");
        const track = reel.querySelector(".hx-reel-track");
        const count = cards.length;
        const slices = 24;
        const slots = [
            [-3, -1.9, .36, 1.05, 90, -70, 0],
            [-2, -2.0, .3, .91, 69, -50, 0],
            [-1, -1.27, .22, .64, 41, -18, .04],
            [0, 0, 0, 0, 0, 0, 1],
            [1, 1.02, -.2, -.72, -27, 13, 1],
            [2, 2.2, -.34, -1, -32, 14, 1],
            [3, 2.95, -.46, -1.25, -35, 15, 1],
            [4, 3.9, -.58, -1.5, -38, 16, 1],
            [5, 4.85, -.7, -1.75, -41, 17, 1]
        ];
        const sample = d => {
            const t = Math.max(-3, Math.min(5, d));
            const i = Math.min(slots.length - 2, Math.floor(t + 3));
            const p0 = slots[Math.max(0, i - 1)];
            const p1 = slots[i];
            const p2 = slots[i + 1];
            const p3 = slots[Math.min(slots.length - 1, i + 2)];
            const u = t - p1[0];
            const out = [];
            for (let k = 1; k < 7; k += 1) {
                const a0 = p0[k];
                const a1 = p1[k];
                const a2 = p2[k];
                const a3 = p3[k];
                out.push(.5 * ((2 * a1) + (-a0 + a2) * u + (2 * a0 - 5 * a1 + 4 * a2 - a3) * u * u + (-a0 + 3 * a1 - 3 * a2 + a3) * u * u * u));
            }
            return out;
        };
        const strips = cards.map(card => {
            const holder = card.querySelector(".hx-reel-frame");
            const image = holder.querySelector("img");
            card.style.setProperty("--img", `url("${image.currentSrc || image.src}")`);
            const list = [];
            for (let k = 0; k < slices; k += 1) {
                const strip = document.createElement("span");
                strip.className = "hx-strip";
                strip.setAttribute("aria-hidden", "true");
                list.push(strip);
                holder.append(strip);
            }
            return list;
        });
        const text = cards.map(card => card.querySelector(".hx-reel-text"));
        reel.classList.add("is-3d");
        let width = 0;
        let camera = 0;
        let target = 0;
        let frame = 0;
        let shown = -1;
        const measure = () => {
            width = window.innerWidth >= 760 ? Math.min(window.innerWidth * .72, window.innerHeight * .54 / .5625, 1200) : window.innerWidth * .86;
            const height = width * .5625;
            track.style.perspective = `${Math.round(Math.max(window.innerWidth, 900) * 1.03)}px`;
            cards.forEach(card => {
                card.style.setProperty("--cw", `${width.toFixed(1)}px`);
                card.style.setProperty("--ch", `${height.toFixed(1)}px`);
                card.style.setProperty("--sw", `${(width / slices).toFixed(2)}px`);
            });
            strips.forEach(list => list.forEach((strip, k) => {
                strip.style.setProperty("--sx", `${(-k * width / slices).toFixed(2)}px`);
            }));
        };
        const readTarget = () => {
            const rect = reel.getBoundingClientRect();
            const travel = rect.height - window.innerHeight;
            const progress = travel > 0 ? clamp(-rect.top / travel) : 0;
            reel.style.setProperty("--rp", Math.max(.02, progress).toFixed(4));
            target = progress * (count - 1);
        };
        const render = () => {
            frame = 0;
            readTarget();
            camera += (target - camera) * .065;
            if (Math.abs(target - camera) < .0005) camera = target;
            cards.forEach((card, i) => {
                const d = i - camera;
                const shaped = d > 0 && d < 1 ? Math.pow(d, .4) : d < 0 && d > -1 ? -Math.pow(-d, .6) : d;
                let [x, y, z, ry, rz] = sample(shaped);
                if (d < 0 && d > -1) {
                    ry = 41 * shaped * shaped;
                    rz = 10 * shaped;
                }
                const travel = Math.abs(d - Math.round(d));
                let opacity;
                if (d < 0) opacity = d > -.85 ? clamp((d + 1.05) / .3) : clamp((d + 1) / .15) * .2;
                else opacity = d < 2.6 ? 1 : 0;
                card.style.visibility = opacity < .01 ? "hidden" : "visible";
                card.style.setProperty("--o", opacity.toFixed(3));
                card.style.zIndex = String(Math.round(500 - d * 100));
                card.style.transform = `translate3d(${(x * width).toFixed(1)}px, ${(y * width).toFixed(1)}px, ${(z * width).toFixed(1)}px) rotateY(${ry.toFixed(2)}deg) rotateZ(${rz.toFixed(2)}deg)`;
                const arc = Math.min(Math.abs(Math.round(d)), 1) * .42 + Math.sin(travel * Math.PI) * 1.05;
                const arcScaled = d < 0 ? (d > -.5 ? -arc * .6 : -arc) : arc;
                card.classList.toggle("is-flat", Math.abs(arcScaled) < .02);
                const radius = Math.abs(arcScaled) > .001 ? width / arcScaled : 0;
                const slice = arcScaled / slices;
                strips[i].forEach((strip, k) => {
                    const offset = k - (slices - 1) / 2;
                    strip.style.transform = radius
                        ? `translateZ(${(-radius).toFixed(1)}px) rotateY(${(offset * slice * 57.2958).toFixed(3)}deg) translateZ(${radius.toFixed(1)}px)`
                        : `translateX(${(offset * width / slices).toFixed(2)}px)`;
                });
                const caption = d < 0 ? clamp((d + .25) / .13) : clamp((.35 - d) / .15);
                text[i].style.transform = `rotateZ(${(-rz).toFixed(2)}deg) rotateY(${(-ry).toFixed(2)}deg)`;
                card.style.setProperty("--text-on", caption.toFixed(3));
            });
            const index = Math.round(camera);
            if (index !== shown && now) {
                shown = index;
                now.textContent = String(index + 1).padStart(2, "0");
            }
            if (camera !== target) schedule();
        };
        const schedule = () => {
            if (!frame) frame = requestAnimationFrame(render);
        };
        measure();
        readTarget();
        camera = target;
        window.addEventListener("scroll", schedule, { passive: true });
        window.addEventListener("resize", () => {
            measure();
            schedule();
        });
        render();
    }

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

    const about = document.querySelector(".hx-small");
    const aboutImage = about && about.querySelector(".hx-small-media img");
    if (aboutImage && !reducedMotion) {
        let top = 0;
        let span = 1;
        let range = 0;
        let last = null;
        aboutImage.style.willChange = "transform";
        const render = y => {
            const p = clamp((y - top) / span);
            const shift = ((p - .5) * 2 * range).toFixed(1);
            if (shift === last) return;
            last = shift;
            aboutImage.style.transform = `translate3d(0, ${shift}px, 0)`;
        };
        onMeasure(() => {
            const viewport = window.innerHeight;
            top = docTop(about) - viewport;
            span = Math.max(1, about.offsetHeight + viewport);
            range = about.offsetHeight * .08;
            last = null;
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
