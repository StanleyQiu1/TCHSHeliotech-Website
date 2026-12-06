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
