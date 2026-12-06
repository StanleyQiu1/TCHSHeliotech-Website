(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const crew = document.querySelector(".hx-crew");
    if (crew) {
        const tabs = [...crew.querySelectorAll("[role=tab]")];
        const panels = [...crew.querySelectorAll("[role=tabpanel]")];
        const media = crew.querySelector(".hx-crew-media");
        const slides = [...crew.querySelectorAll(".hp-slide")];
        const dots = [...crew.querySelectorAll(".hx-dots span")];
        const edge = crew.querySelector(".hp-edge");
        const WIPE = "cubic-bezier(.77, 0, .175, 1)";
        const OUT = "cubic-bezier(.23, 1, .32, 1)";
        const CURTAIN = 980;
        let current = Math.max(0, tabs.findIndex(tab => tab.getAttribute("aria-selected") === "true"));
        let layer = 2;
        let live = null;
        let timer = 0;
        let clones = [];

        panels.forEach(panel => {
            const p = panel.querySelector(".hx-p");
            if (!p) return;
            const text = p.textContent.replace(/\s+/g, " ").trim();
            const sr = document.createElement("span");
            sr.className = "visually-hidden";
            sr.textContent = text;
            const vis = document.createElement("span");
            vis.setAttribute("aria-hidden", "true");
            text.split(" ").forEach((word, i) => {
                const w = document.createElement("span");
                w.className = "hp-w";
                const inner = document.createElement("span");
                inner.textContent = word;
                w.appendChild(inner);
                if (i) vis.appendChild(document.createTextNode(" "));
                vis.appendChild(w);
            });
            p.replaceChildren(sr, vis);
        });

        const warm = () => slides.forEach(slide => {
            const img = slide.querySelector("img");
            img.loading = "eager";
            if (img.decode) img.decode().catch(() => {});
        });
        if ("IntersectionObserver" in window) {
            const near = new IntersectionObserver(entries => {
                if (!entries.some(entry => entry.isIntersecting)) return;
                warm();
                near.disconnect();
            }, { rootMargin: "800px 0px" });
            near.observe(crew);
        } else {
            warm();
        }

        const parts = slide => [slide, slide.firstElementChild, slide.querySelector("img"), slide.querySelector(".hp-shade")];
        const stop = el => el.getAnimations().forEach(a => a.cancel());
        const stopDeep = el => { stop(el); el.querySelectorAll("*").forEach(stop); };

        const setTabs = index => {
            tabs.forEach((tab, i) => {
                const on = i === index;
                tab.setAttribute("aria-selected", String(on));
                tab.tabIndex = on ? 0 : -1;
                dots[i].classList.toggle("is-active", on);
                slides[i].classList.toggle("is-active", on);
            });
        };

        const settle = () => {
            clearTimeout(timer);
            live = null;
            clones.forEach(c => c.remove());
            clones = [];
            stop(edge);
            slides.forEach((slide, i) => {
                parts(slide).forEach(stop);
                slide.classList.toggle("is-shown", i === current);
                slide.style.zIndex = i === current ? "1" : "";
            });
            layer = 2;
            panels.forEach((panel, i) => {
                stopDeep(panel);
                panel.hidden = i !== current;
                panel.inert = false;
                panel.classList.toggle("is-active", i === current);
            });
        };

        const freeze = slide => {
            const copy = slide.cloneNode(true);
            const from = parts(slide);
            const to = parts(copy);
            from.forEach((el, i) => {
                const cs = getComputedStyle(el);
                to[i].style.transform = cs.transform === "none" ? "" : cs.transform;
                to[i].style.scale = cs.scale;
                to[i].style.opacity = cs.opacity;
            });
            copy.classList.add("is-shown", "is-clone");
            copy.style.zIndex = slide.style.zIndex;
            copy.setAttribute("aria-hidden", "true");
            copy.querySelector("img").alt = "";
            slide.after(copy);
            clones.push(copy);
        };

        const swapText = to => {
            panels.forEach((panel, i) => {
                if (i === to || panel.hidden) return;
                const cs = getComputedStyle(panel);
                const o = parseFloat(cs.opacity);
                stop(panel);
                panel.inert = true;
                panel.classList.remove("is-active");
                panel.animate([
                    { opacity: o, transform: cs.transform === "none" ? "translate3d(0, 0, 0)" : cs.transform },
                    { opacity: 0, transform: "translate3d(0, -14px, 0)" }
                ], { duration: 240, easing: "cubic-bezier(.4, 0, .6, 1)", fill: "both" });
            });
            const panel = panels[to];
            stopDeep(panel);
            panel.hidden = false;
            panel.inert = false;
            panel.classList.add("is-active");
            const head = panel.querySelector(".hp-mask > .et");
            if (head) head.animate([{ transform: "translate3d(0, 105%, 0)" }, { transform: "translate3d(0, 0, 0)" }], { duration: 900, delay: 160, easing: OUT, fill: "both" });
            const words = [...panel.querySelectorAll(".hp-w > span")];
            const step = Math.min(16, 420 / Math.max(1, words.length));
            words.forEach((w, i) => w.animate([{ transform: "translate3d(0, 110%, 0)" }, { transform: "translate3d(0, 0, 0)" }], { duration: 820, delay: 240 + i * step, easing: OUT, fill: "both" }));
            [...panel.querySelectorAll(".hx-cells > div")].forEach((cell, i) => cell.animate([
                { opacity: 0, transform: "translate3d(0, 16px, 0)" },
                { opacity: 1, transform: "translate3d(0, 0, 0)" }
            ], { duration: 760, delay: 480 + i * 90, easing: OUT, fill: "both" }));
        };

        const select = (index, focus, forced) => {
            if (focus) tabs[index].focus();
            if (index === current) return;
            const from = current;
            current = index;
            setTabs(index);

            if (reduce || !media.animate) {
                settle();
                return;
            }

            if (live && live.from === index) {
                live.anims.forEach(a => a.reverse());
                live = { from: live.to, to: index, anims: live.anims };
            } else {
                const dir = forced || (index > from ? 1 : -1);
                const inS = slides[index];
                const outS = slides[from];
                if (inS.classList.contains("is-shown")) freeze(inS);
                parts(inS).forEach(stop);
                inS.classList.add("is-shown");
                inS.style.zIndex = String(++layer);
                const [, outIn, , outShade] = parts(outS);
                const inCs = getComputedStyle(outIn).transform;
                const shadeO = parseFloat(getComputedStyle(outShade).opacity);
                stop(outIn);
                stop(outShade);
                const [slide, inner, img, shade] = parts(inS);
                const opts = { duration: CURTAIN, easing: WIPE, fill: "both" };
                const w = media.getBoundingClientRect().width;
                stop(edge);
                edge.style.left = dir > 0 ? "-3px" : "100%";
                const anims = [
                    slide.animate([{ transform: `translate3d(${dir * 100}%, 0, 0)` }, { transform: "translate3d(0, 0, 0)" }], opts),
                    img.animate([{ transform: `translate3d(${dir * -78}%, 0, 0) scale(1.08)` }, { transform: "translate3d(0, 0, 0) scale(1)" }], { duration: CURTAIN + 220, easing: WIPE, fill: "both" }),
                    shade.animate([{ opacity: 0 }, { opacity: 0 }], opts),
                    inner.animate([{ transform: "translate3d(0, 0, 0)" }, { transform: "translate3d(0, 0, 0)" }], opts),
                    outIn.animate([{ transform: inCs === "none" ? "translate3d(0, 0, 0)" : inCs }, { transform: `translate3d(${dir * -9}%, 0, 0)` }], opts),
                    outShade.animate([{ opacity: shadeO }, { opacity: .6 }], opts),
                    edge.animate([{ transform: `translate3d(${dir * w}px, 0, 0)` }, { transform: "translate3d(0, 0, 0)" }], opts)
                ];
                live = { from, to: index, anims };
            }
            swapText(index);
            clearTimeout(timer);
            timer = setTimeout(settle, CURTAIN + 420);
        };

        settle();

        tabs.forEach((tab, i) => {
            tab.addEventListener("click", () => select(i, false));
            tab.addEventListener("keydown", event => {
                const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
                if (event.key === "Home" || event.key === "End") {
                    event.preventDefault();
                    select(event.key === "Home" ? 0 : tabs.length - 1, true);
                } else if (step) {
                    event.preventDefault();
                    select((i + step + tabs.length) % tabs.length, true, step);
                }
            });
        });

        let start = null;
        media.addEventListener("pointerdown", event => {
            if (!event.isPrimary) return;
            start = { x: event.clientX, y: event.clientY, t: performance.now() };
        });
        media.addEventListener("pointercancel", () => { start = null; });
        media.addEventListener("pointerup", event => {
            if (!start) return;
            const dx = event.clientX - start.x;
            const dy = event.clientY - start.y;
            const v = Math.abs(dx) / Math.max(1, performance.now() - start.t);
            start = null;
            if (Math.abs(dx) < Math.abs(dy) * 1.2) return;
            if (Math.abs(dx) < 48 && !(Math.abs(dx) > 16 && v > .4)) return;
            const step = dx < 0 ? 1 : -1;
            select((current + step + tabs.length) % tabs.length, false, step);
        });
    }

    const reveals = document.querySelectorAll("[data-hp-reveal]");
    if (reduce || !("IntersectionObserver" in window)) {
        reveals.forEach(el => el.classList.add("is-in"));
    } else {
        const io = new IntersectionObserver(entries => {
            entries.forEach(entry => {
                if (!entry.isIntersecting) return;
                entry.target.classList.add("is-in");
                io.unobserve(entry.target);
            });
        }, { threshold: .22, rootMargin: "0px 0px -6% 0px" });
        reveals.forEach(el => io.observe(el));
    }
})();
