(() => {
    "use strict";

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const clamp = value => Math.min(1, Math.max(0, value));

    const header = document.querySelector(".site-header");
    const feature = document.querySelector(".hx-feature");

    const currentFile = decodeURIComponent(location.pathname.split("/").pop() || "index.html").toLowerCase();
    document.querySelectorAll("#navigation a, .nav-cta").forEach(link => {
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
    const glide = nav && nav.querySelector(".nav-glide");
    const toggle = document.querySelector(".nav-toggle");
    const main = document.querySelector("main");
    const compact = window.matchMedia("(max-width: 1080px)");

    if (nav && glide) {
        const homeLink = () => nav.querySelector("a[aria-current]");
        const glideTo = link => {
            if (!link || compact.matches) {
                nav.classList.remove("is-gliding");
                return;
            }
            glide.style.setProperty("--glide-x", `${link.offsetLeft}px`);
            glide.style.setProperty("--glide-w", `${link.offsetWidth}px`);
            nav.classList.add("is-gliding");
        };
        const rest = () => glideTo(homeLink());

        nav.addEventListener("pointerover", event => {
            const link = event.target.closest("a");
            if (link && event.pointerType === "mouse") glideTo(link);
        });
        nav.addEventListener("pointerleave", rest);
        nav.addEventListener("focusin", event => {
            if (event.target.matches(":focus-visible")) glideTo(event.target);
        });
        nav.addEventListener("focusout", rest);
        document.fonts.ready.then(rest);
    }

    if (nav && toggle) {
        const label = toggle.querySelector(".nav-toggle-label");
        const setOpen = (open, returnFocus) => {
            nav.classList.toggle("open", open);
            header.classList.toggle("menu-open", open);
            document.body.classList.toggle("nav-open", open);
            toggle.setAttribute("aria-expanded", String(open));
            label.textContent = open ? "Close" : "Menu";
            if (main) main.inert = open;
            if (open) nav.querySelector("a").focus({ preventScroll: true });
            else if (returnFocus) toggle.focus();
        };

        toggle.addEventListener("click", () => setOpen(!nav.classList.contains("open"), false));
        nav.addEventListener("click", event => {
            if (event.target.closest("a")) setOpen(false, false);
        });
        document.addEventListener("keydown", event => {
            if (event.key === "Escape" && nav.classList.contains("open")) setOpen(false, true);
        });
        compact.addEventListener("change", () => {
            if (!compact.matches && nav.classList.contains("open")) setOpen(false, false);
        });
    }

    const orbit = document.querySelector(".hx-orbit");
    if (orbit) {
        const cards = [...orbit.querySelectorAll(".hx-orbit-card")];
        const step = (Math.PI * 2) / cards.length;
        let angle = -Math.PI / 2;
        let boost = 0;
        let last = 0;
        let lastScroll = window.scrollY;
        let running = false;
        let frame = 0;
        const ring = orbit.querySelector(".hx-orbit-ring");
        const title = document.querySelector(".hx-hero-title");
        const center = () => {
            if (!title) return;
            const box = orbit.getBoundingClientRect();
            const head = title.getBoundingClientRect();
            ring.style.top = `${(head.top + head.height / 2 - box.top).toFixed(1)}px`;
        };
        const place = () => {
            const rx = Math.min(window.innerWidth * (window.innerWidth < 760 ? .44 : .41), 660);
            const ry = window.innerWidth < 760 ? Math.min(window.innerHeight * .21, 190) : Math.min(window.innerHeight * .29, 270);
            cards.forEach((card, i) => {
                const a = angle + i * step;
                const depth = Math.sin(a);
                const near = (depth + 1) / 2;
                const x = Math.cos(a) * rx;
                const y = depth * ry;
                const scale = .58 + near * .56;
                card.style.transform = `perspective(1100px) translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotateY(${(-Math.cos(a) * 16).toFixed(2)}deg) scale(${scale.toFixed(3)})`;
                card.style.opacity = (.45 + near * .55).toFixed(3);
                card.style.zIndex = String(depth > .6 ? 60 + Math.round(near * 40) : Math.round(near * 40));
            });
        };
        const tick = now => {
            frame = 0;
            if (!running) return;
            const dt = last ? Math.min(now - last, 64) / 1000 : 0;
            last = now;
            const scrolled = window.scrollY - lastScroll;
            lastScroll = window.scrollY;
            boost = boost * .92 + scrolled * .0009;
            angle += dt * .075 + boost * dt * 6;
            place();
            frame = requestAnimationFrame(tick);
        };
        center();
        place();
        window.addEventListener("resize", () => {
            center();
            place();
        });
        if (!reducedMotion && "IntersectionObserver" in window) {
            new IntersectionObserver(([entry]) => {
                running = entry.isIntersecting;
                last = 0;
                if (running && !frame) frame = requestAnimationFrame(tick);
            }).observe(orbit);
        }
    }

    if (feature) {
        const slides = [...feature.querySelectorAll(".hx-slide")];
        const images = [...feature.querySelectorAll(".hx-feature-media img")];
        let active = 0;
        let frame = 0;
        const update = () => {
            frame = 0;
            const rect = feature.getBoundingClientRect();
            const travel = rect.height - window.innerHeight;
            const progress = travel > 0 ? clamp(-rect.top / travel) : 0;
            feature.style.setProperty("--fp", progress.toFixed(4));
            const index = Math.min(slides.length - 1, Math.floor(progress * slides.length));
            if (index === active) return;
            active = index;
            slides.forEach((slide, i) => slide.classList.toggle("is-active", i === index));
            images.forEach((image, i) => image.classList.toggle("is-active", i === index));
        };
        const schedule = () => {
            if (!frame) frame = requestAnimationFrame(update);
        };
        window.addEventListener("scroll", schedule, { passive: true });
        window.addEventListener("resize", schedule);
        update();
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
