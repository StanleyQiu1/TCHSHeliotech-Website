(() => {
    "use strict";

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const clamp = value => Math.min(1, Math.max(0, value));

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
        let ticking = false;
        window.addEventListener("scroll", () => {
            if (ticking) return;
            ticking = true;
            requestAnimationFrame(() => {
                const y = window.scrollY;
                if (Math.abs(y - lastY) > 6) {
                    header.classList.toggle("is-hidden", y > lastY && y > window.innerHeight * .6);
                    lastY = y;
                }
                ticking = false;
            });
        }, { passive: true });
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
        const glyphs = [...hero.querySelectorAll(".hx-hero-type path")];
        const order = glyphs.map((glyph, i) => ({ glyph, key: Math.sin(i * 12.9898) * 43758.5453 % 1 }))
            .sort((a, b) => Math.abs(a.key) - Math.abs(b.key));
        order.forEach((item, i) => {
            item.start = .06 + (i / Math.max(1, order.length - 1)) * .4;
        });
        let heroFrame = 0;
        const shrink = () => {
            heroFrame = 0;
            const rect = hero.getBoundingClientRect();
            const travel = rect.height - window.innerHeight;
            const x = travel > 0 ? clamp(-rect.top / travel) : 0;
            hero.style.setProperty("--s", (x * (2 - x)).toFixed(4));
            order.forEach(item => {
                item.glyph.style.opacity = clamp(1 - (x - item.start) / .05).toFixed(3);
            });
        };
        window.addEventListener("scroll", () => {
            if (!heroFrame) heroFrame = requestAnimationFrame(shrink);
        }, { passive: true });
        window.addEventListener("resize", shrink);
        shrink();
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
        el.innerHTML = words.map((word, index) => `<span class="gw" style="--gi:${index}">${word}</span>`).join(" ");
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
        }, { threshold: .4 });
        freeBlinks.forEach(el => blinkObserver.observe(el));
    } else {
        freeBlinks.forEach(el => el.classList.add("is-in"));
    }

    if (feature) {
        const slides = [...feature.querySelectorAll(".hx-slide")];
        const images = [...feature.querySelectorAll(".hx-feature-media img")];
        let active = -1;
        let grown = false;
        let frame = 0;
        const show = () => {
            slides.forEach((slide, i) => {
                const on = i === active;
                slide.classList.toggle("is-active", on);
                slide.querySelectorAll("[data-blink]").forEach(el => el.classList.toggle("is-in", on && grown));
            });
            images.forEach((image, i) => image.classList.toggle("is-active", i === active));
        };
        const update = () => {
            frame = 0;
            const rect = feature.getBoundingClientRect();
            const start = window.innerHeight * .75;
            const x = clamp((start - rect.top) / start);
            const g = reducedMotion ? 1 : x * x * (3 - 2 * x);
            feature.style.setProperty("--g", g.toFixed(4));
            const travel = rect.height - window.innerHeight;
            const progress = travel > 0 ? clamp(-rect.top / travel) : 0;
            feature.style.setProperty("--fp", progress.toFixed(4));
            const index = Math.min(slides.length - 1, Math.floor(progress * slides.length));
            const isGrown = g > .85;
            if (index === active && isGrown === grown) return;
            active = index;
            grown = isGrown;
            feature.classList.toggle("is-grown", grown);
            show();
        };
        const schedule = () => {
            if (!frame) frame = requestAnimationFrame(update);
        };
        window.addEventListener("scroll", schedule, { passive: true });
        window.addEventListener("resize", schedule);
        update();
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
        let coverFrame = 0;
        const growCovers = () => {
            coverFrame = 0;
            const vh = window.innerHeight;
            covers.forEach(cover => {
                const top = cover.getBoundingClientRect().top;
                const g = clamp((vh - top) / (vh * .75));
                cover.style.setProperty("--g", (g * g * (3 - 2 * g)).toFixed(4));
            });
        };
        window.addEventListener("scroll", () => {
            if (!coverFrame) coverFrame = requestAnimationFrame(growCovers);
        }, { passive: true });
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
        let frame = 0;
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
        const render = () => {
            frame = 0;
            const rect = stack.getBoundingClientRect();
            const travel = rect.height - window.innerHeight;
            const p = travel > 0 ? clamp(-rect.top / travel) : 1;
            const n = cards.length;
            const lift = Math.min(2.2, Math.max(1, (stick.clientHeight * .5) / (slots[0] ? slots[0].h : 1)));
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
        window.addEventListener("scroll", () => {
            if (!frame) frame = requestAnimationFrame(render);
        }, { passive: true });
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
