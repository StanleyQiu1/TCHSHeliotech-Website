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
        const count = cards.length;
        const step = 360 / count;
        const slices = 18;
        const toRad = Math.PI / 180;
        const strips = cards.map(card => {
            const frame = card.querySelector(".hx-reel-frame");
            const image = frame.querySelector("img");
            const source = image.currentSrc || image.src;
            const list = [];
            for (let k = 0; k < slices; k += 1) {
                const strip = document.createElement("span");
                strip.className = "hx-strip";
                strip.setAttribute("aria-hidden", "true");
                strip.style.setProperty("--k", k);
                list.push(strip);
                frame.append(strip);
            }
            card.style.setProperty("--img", `url("${source}")`);
            return list;
        });
        reel.classList.add("is-3d");
        let size = { w: 0, h: 0, r: 0 };
        let frame = 0;
        let shown = -1;
        let lastY = window.scrollY;
        let bend = 0;
        const measure = () => {
            const w = window.innerWidth >= 760 ? Math.min(window.innerWidth * .46, 760) : window.innerWidth * .74;
            const h = w * .625;
            const arc = step * .84 * toRad;
            size = { w, h, r: w / arc };
            cards.forEach(card => {
                card.style.setProperty("--cw", `${w.toFixed(1)}px`);
                card.style.setProperty("--ch", `${h.toFixed(1)}px`);
                card.style.setProperty("--sw", `${(w / slices).toFixed(2)}px`);
            });
            strips.forEach(list => list.forEach((strip, k) => {
                strip.style.setProperty("--sx", `${(-k * w / slices).toFixed(2)}px`);
            }));
        };
        const render = () => {
            frame = 0;
            const rect = reel.getBoundingClientRect();
            const travel = rect.height - window.innerHeight;
            const progress = travel > 0 ? clamp(-rect.top / travel) : 0;
            const velocity = window.scrollY - lastY;
            lastY = window.scrollY;
            bend = bend * .86 + Math.min(Math.abs(velocity) * .012, 1.2) * .14;
            const turn = progress * (count - 1) * step;
            const { w, r } = size;
            const local = r / (1 + bend * 1.6);
            const slice = (w / slices) / local;
            cards.forEach((card, i) => {
                const angle = i * step - turn;
                const facing = Math.cos(angle * toRad);
                card.style.transform = `translateZ(${(-r).toFixed(1)}px) rotateX(-7deg) rotateY(${angle.toFixed(2)}deg)`;
                card.style.opacity = clamp(facing * 1.6 + .35).toFixed(3);
                card.style.zIndex = String(Math.round(facing * 100) + 100);
                card.style.setProperty("--text-on", clamp((facing - .94) * 16).toFixed(3));
                strips[i].forEach((strip, k) => {
                    const offset = (k - (slices - 1) / 2) * slice;
                    strip.style.transform = `translateZ(${(r - local).toFixed(1)}px) rotateY(${(offset / toRad).toFixed(3)}deg) translateZ(${local.toFixed(1)}px)`;
                    strip.style.setProperty("--shade", (.62 + .38 * Math.cos(angle * toRad + offset)).toFixed(3));
                });
                card.querySelector(".hx-reel-text").style.transform = `translateZ(${r.toFixed(1)}px)`;
            });
            reel.style.setProperty("--rp", Math.max(.02, progress).toFixed(4));
            const index = Math.round(progress * (count - 1));
            if (index !== shown && now) {
                shown = index;
                now.textContent = String(index + 1).padStart(2, "0");
            }
            if (bend > .002) schedule();
        };
        const schedule = () => {
            if (!frame) frame = requestAnimationFrame(render);
        };
        measure();
        window.addEventListener("scroll", schedule, { passive: true });
        window.addEventListener("resize", () => {
            measure();
            schedule();
        });
        render();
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
