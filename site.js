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
        const gsap = window.gsap || null;
        const ScrollTrigger = window.ScrollTrigger || null;
        const HIDDEN = 132;
        const PLACE_WORDS = ["First place", "Second place", "Third place"];
        const items = [...podium.querySelectorAll(".hx-podium-data li")].map(li => ({
            year: li.dataset.year,
            division: li.dataset.division,
            place: PLACE_WORDS[(Number(li.dataset.place) || 1) - 1] || ""
        }));
        const counts = items.map((item, index) => String(index + 1).padStart(2, "0"));

        const makeSwitcher = (layers, { each = 0, enterDelay = 0.16 } = {}) => {
            let active = 0;
            const offset = el => (gsap ? gsap.getProperty(el, "yPercent") : 0);
            const hidden = els => els.every(el => Math.abs(offset(el)) >= HIDDEN - 0.5);
            layers.forEach((els, k) => {
                if (!gsap) els.forEach(el => { el.style.visibility = k === active ? "" : "hidden"; });
                else if (reducedMotion) gsap.set(els, { autoAlpha: k === active ? 1 : 0 });
                else gsap.set(els, { yPercent: k === active ? 0 : HIDDEN });
            });
            const swap = (next, direction, delay = 0, instant = false) => {
                if (next === active || !layers[next]) return false;
                active = next;
                if (!gsap) {
                    layers.forEach((els, k) => els.forEach(el => { el.style.visibility = k === next ? "" : "hidden"; }));
                    return true;
                }
                if (instant) {
                    layers.forEach((els, k) => {
                        gsap.killTweensOf(els);
                        gsap.set(els, reducedMotion ? { autoAlpha: k === next ? 1 : 0 } : { yPercent: k === next ? 0 : HIDDEN });
                    });
                    return true;
                }
                if (reducedMotion) {
                    layers.forEach((els, k) => gsap.to(els, { autoAlpha: k === next ? 1 : 0, duration: 0.2, ease: "power1.out", overwrite: true }));
                    return true;
                }
                const from = direction > 0 ? "start" : "end";
                layers.forEach((els, k) => {
                    if (k === next || hidden(els)) return;
                    gsap.killTweensOf(els);
                    gsap.to(els, { yPercent: -HIDDEN * direction, duration: 0.32, delay, ease: "power2.in", stagger: { each, from } });
                });
                const incoming = layers[next];
                gsap.killTweensOf(incoming);
                if (hidden(incoming)) {
                    gsap.set(incoming, { yPercent: HIDDEN * direction });
                    gsap.to(incoming, { yPercent: 0, duration: 0.62, delay: delay + enterDelay, ease: "power3.out", stagger: { each: each * 1.6, from } });
                } else {
                    gsap.to(incoming, { yPercent: 0, duration: 0.42, ease: "power3.out", stagger: { each, from } });
                }
                return true;
            };
            return swap;
        };

        const digitWidth = digit => {
            const symbol = document.getElementById(`hx-digit-${digit}`);
            return symbol ? Number(symbol.dataset.w) / 1000 : 0.94;
        };
        const glyph = digit => `<span class="hx-odo-g"><svg class="hx-glyph" viewBox="0 -700 ${Math.round(digitWidth(digit) * 1000)} 720" style="width:${digitWidth(digit).toFixed(3)}em" aria-hidden="true" focusable="false"><use href="#hx-digit-${digit}"></use></svg></span>`;
        const makeOdometer = (el, values) => {
            if (!el) return () => {};
            const length = Math.max(...values.map(value => value.length));
            const sets = Array.from({ length }, (_, i) => [...new Set(values.map(value => value[i]))]);
            el.innerHTML = sets.map(set => `<span class="hx-odo" style="width:${Math.max(...set.map(digitWidth)).toFixed(3)}em">${set.map(glyph).join("")}</span>`).join("");
            const switches = [...el.children].map((slot, i) => makeSwitcher([...slot.children].map(child => [child]), { enterDelay: 0 }));
            return (value, direction, instant) => {
                let order = 0;
                [...value].forEach((digit, i) => {
                    if (switches[i](sets[i].indexOf(digit), direction, order * 0.06, instant)) order += 1;
                });
                el.dataset.value = value;
            };
        };
        const makeLine = (el, labels) => {
            if (!el) return () => {};
            const unique = [...new Set(labels)];
            el.innerHTML = `<span class="hx-layers">${unique.map(label => `<span class="hx-layer">${label.split(" ").map(word => `<span class="hx-word">${[...word].map(char => `<span class="hx-char">${char}</span>`).join("")}</span>`).join(" ")}</span>`).join("")}</span>`;
            const layers = [...el.querySelectorAll(".hx-layer")].map(layer => [...layer.querySelectorAll(".hx-char")]);
            const swap = makeSwitcher(layers, { each: 0.012 });
            return (label, direction, delay, instant) => swap(unique.indexOf(label), direction, delay, instant);
        };

        const year = makeOdometer(podium.querySelector(".hx-podium-year"), items.map(item => item.year));
        const counter = makeOdometer(podium.querySelector(".hx-podium-now"), counts);
        const division = makeLine(podium.querySelector(".hx-podium-div"), items.map(item => item.division));
        const place = makeLine(podium.querySelector(".hx-podium-place"), items.map(item => item.place));
        const bar = podium.querySelector(".hx-podium-foot .hx-reel-bar span");
        const setBar = gsap && bar ? gsap.quickSetter(bar, "scaleX") : value => { if (bar) bar.style.transform = `scaleX(${value})`; };

        let scene = null;
        let active = -1;
        const showStep = (index, instant) => {
            const direction = index >= active ? 1 : -1;
            active = index;
            const item = items[index];
            year(item.year, direction, instant);
            counter(counts[index], direction, instant);
            division(item.division, direction, 0, instant);
            place(item.place, direction, 0.06, instant);
            podium.dataset.step = String(index);
            if (scene) scene.show(index, instant);
        };
        const setProgress = progress => {
            setBar(Math.max(0.02, progress));
            const raw = progress * items.length - 0.5;
            const candidate = Math.min(items.length - 1, Math.max(0, Math.round(raw)));
            if (candidate === active) return;
            if (active >= 0 && Math.abs(raw - active) < 0.64) return;
            showStep(candidate, active < 0);
        };
        if (items.length) {
            if (gsap && ScrollTrigger) {
                const trigger = ScrollTrigger.create({
                    trigger: podium,
                    start: "top top",
                    end: "bottom bottom",
                    onUpdate: self => setProgress(self.progress),
                    onRefresh: self => setProgress(self.progress)
                });
                setProgress(trigger.progress);
            } else {
                const measure = () => {
                    const rect = podium.getBoundingClientRect();
                    const span = rect.height - window.innerHeight;
                    setProgress(span > 0 ? clamp(-rect.top / span) : 0);
                };
                if (window.HX && window.HX.onScroll) window.HX.onScroll(measure);
                else window.addEventListener("scroll", measure, { passive: true });
                measure();
            }
        }

        const loadScene = () => import("./js/podium.js?v=3")
            .then(module => {
                scene = module.mountPodium(podium, { gsap, reduced: reducedMotion });
                if (!scene) podium.classList.add("no-webgl");
                else scene.show(Math.max(0, active), true);
            })
            .catch(() => podium.classList.add("no-webgl"));
        if ("IntersectionObserver" in window) {
            const nearPodium = new IntersectionObserver(entries => {
                if (!entries.some(entry => entry.isIntersecting)) return;
                nearPodium.disconnect();
                loadScene();
            }, { rootMargin: "150% 0px" });
            nearPodium.observe(podium);
        } else {
            loadScene();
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
