(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fineQuery = window.matchMedia("(hover: hover) and (pointer: fine) and (min-width: 761px)");
    const listen = (query, fn) => {
        if (query.addEventListener) query.addEventListener("change", fn);
        else query.addListener(fn);
    };

    const path = document.querySelector(".tc-path");
    if (path && !reduced) {
        const nodes = [...path.querySelectorAll(".tc-node")];
        const row = window.matchMedia("(min-width: 761px)");
        let lit = 0;
        let target = 0;
        let timer = 0;
        let frame = 0;
        path.classList.add("is-armed");
        const step = () => {
            timer = 0;
            if (lit < target) {
                nodes[lit].classList.add("is-lit");
                lit += 1;
            } else if (lit > target) {
                lit -= 1;
                nodes[lit].classList.remove("is-lit");
            }
            if (lit !== target) timer = window.setTimeout(step, 150);
        };
        const measure = () => {
            frame = 0;
            const vh = window.innerHeight;
            if (row.matches) {
                const top = path.getBoundingClientRect().top;
                const p = Math.min(1, Math.max(0, (vh * .86 - top) / (vh * .42)));
                target = Math.round(p * nodes.length);
            } else {
                target = nodes.filter(node => node.getBoundingClientRect().top < vh * .85).length;
            }
            if (!timer && lit !== target) step();
        };
        if (window.HX) window.HX.onScroll(measure);
        else window.addEventListener("scroll", () => {
            if (!frame) frame = requestAnimationFrame(measure);
        }, { passive: true });
        window.addEventListener("resize", measure);
        measure();
    }

    const sys = document.querySelector(".tc-sys");
    if (sys) {
        const tablist = sys.querySelector(".tc-tabs");
        const tabs = [...sys.querySelectorAll(".tc-tab")];
        const panels = [...sys.querySelectorAll(".tc-panel")];
        const wide = window.matchMedia("(min-width: 900px)");
        let current = 0;

        const select = (index, focus, animate) => {
            current = index;
            tabs.forEach((tab, i) => {
                const on = i === index;
                tab.setAttribute("aria-selected", String(on));
                tab.tabIndex = on ? 0 : -1;
            });
            panels.forEach((panel, i) => {
                panel.hidden = i !== index;
            });
            const panel = panels[index];
            if (animate && !reduced) {
                panel.classList.remove("is-entering");
                void panel.offsetWidth;
                panel.classList.add("is-entering");
            }
            if (focus) tabs[index].focus();
        };

        const apply = () => {
            const on = wide.matches;
            sys.classList.toggle("is-tabbed", on);
            tablist.hidden = !on;
            panels.forEach((panel, i) => {
                if (on) {
                    panel.setAttribute("role", "tabpanel");
                    panel.setAttribute("aria-labelledby", tabs[i].id);
                    panel.tabIndex = 0;
                } else {
                    panel.removeAttribute("role");
                    panel.removeAttribute("aria-labelledby");
                    panel.removeAttribute("tabindex");
                    panel.hidden = false;
                    panel.classList.remove("is-entering");
                }
            });
            if (on) select(current, false, false);
        };

        const fromHash = () => {
            const id = decodeURIComponent(window.location.hash.slice(1));
            const index = panels.findIndex(panel => panel.id === id);
            if (index < 0) return;
            if (wide.matches) {
                select(index, false, false);
                sys.scrollIntoView({ block: "start" });
            } else {
                panels[index].scrollIntoView({ block: "start" });
            }
        };

        tabs.forEach((tab, i) => {
            tab.addEventListener("click", () => {
                if (i !== current) select(i, false, true);
            });
            tab.addEventListener("keydown", event => {
                const keys = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };
                let next = -1;
                if (event.key in keys) next = (i + keys[event.key] + tabs.length) % tabs.length;
                if (event.key === "Home") next = 0;
                if (event.key === "End") next = tabs.length - 1;
                if (next < 0) return;
                event.preventDefault();
                select(next, true, false);
            });
        });

        listen(wide, apply);
        window.addEventListener("hashchange", fromHash);
        apply();

        if (!reduced && "IntersectionObserver" in window) {
            const reveal = new IntersectionObserver(entries => {
                entries.forEach(entry => {
                    if (!entry.isIntersecting) return;
                    entry.target.classList.add("is-in");
                    reveal.unobserve(entry.target);
                });
            }, { rootMargin: "0px 0px -12% 0px" });
            sys.classList.add("is-staged");
            sys.querySelectorAll(".tc-panel-media").forEach(media => reveal.observe(media));
        }
        if (window.location.hash) requestAnimationFrame(fromHash);
    }

    const sheet = document.querySelector(".tc-sheet-frame");
    if (sheet) {
        const hint = document.querySelector(".tc-sheet-hint");
        const image = sheet.querySelector(".tc-sheet-img");
        const zoom = 3;
        let loupe = null;
        let big = null;
        let on = false;
        let x = 0;
        let y = 0;
        let size = 0;
        let ox = 0;
        let oy = 0;
        let raf = 0;

        const draw = () => {
            raf = 0;
            const half = size / 2;
            loupe.style.transform = `translate3d(${(x - half).toFixed(1)}px, ${(y - half).toFixed(1)}px, 0)`;
            big.style.transform = `translate3d(${(half - (x - ox) * zoom).toFixed(1)}px, ${(half - (y - oy) * zoom).toFixed(1)}px, 0)`;
        };
        const track = event => {
            if (!on) return;
            const rect = sheet.getBoundingClientRect();
            x = event.clientX - rect.left;
            y = event.clientY - rect.top;
            if (!raf) raf = requestAnimationFrame(draw);
        };
        const build = () => {
            loupe = document.createElement("div");
            big = document.createElement("img");
            loupe.className = "tc-loupe";
            loupe.setAttribute("aria-hidden", "true");
            big.alt = "";
            big.decoding = "async";
            loupe.append(big);
            sheet.append(loupe);
            sheet.addEventListener("pointerenter", event => {
                if (!on) return;
                if (!big.getAttribute("src")) big.src = image.dataset.full || image.currentSrc || image.src;
                size = loupe.offsetWidth;
                ox = image.offsetLeft;
                oy = image.offsetTop;
                big.style.width = `${image.clientWidth * zoom}px`;
                track(event);
                draw();
                loupe.classList.add("is-on");
            });
            sheet.addEventListener("pointermove", track);
            sheet.addEventListener("pointerleave", () => loupe.classList.remove("is-on"));
        };
        const mode = () => {
            on = fineQuery.matches;
            if (hint) hint.textContent = on ? hint.dataset.fine : hint.dataset.coarse;
            if (on) {
                sheet.removeAttribute("tabindex");
                sheet.removeAttribute("role");
                sheet.removeAttribute("aria-label");
                if (!loupe) build();
            } else {
                sheet.tabIndex = 0;
                sheet.setAttribute("role", "region");
                sheet.setAttribute("aria-label", "Schematic, scroll to pan");
                if (loupe) loupe.classList.remove("is-on");
            }
        };
        listen(fineQuery, mode);
        mode();
    }
})();
