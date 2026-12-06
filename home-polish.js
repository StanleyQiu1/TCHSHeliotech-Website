(() => {
    document.documentElement.classList.add("hp-js");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const reveals = [...document.querySelectorAll("[data-hp-reveal]")];
    const reveal = el => el.classList.add("is-in");
    if (reduce || !("IntersectionObserver" in window)) {
        reveals.forEach(reveal);
    } else {
        const io = new IntersectionObserver(entries => {
            const hits = entries.filter(entry => entry.isIntersecting).map(entry => entry.target);
            hits.sort((a, b) => reveals.indexOf(a) - reveals.indexOf(b));
            hits.filter(el => el.classList.contains("hp-stat")).forEach((el, k) => el.style.setProperty("--i", String(k)));
            hits.forEach(el => {
                reveal(el);
                io.unobserve(el);
            });
        }, { threshold: .22, rootMargin: "0px 0px -6% 0px" });
        reveals.forEach(el => io.observe(el));
    }

    document.querySelectorAll("#systems .result-row").forEach(row => {
        const ink = document.createElement("div");
        ink.className = "hp-ink";
        ink.setAttribute("aria-hidden", "true");
        [...row.children].forEach(cell => ink.appendChild(cell.cloneNode(true)));
        ink.querySelectorAll("h3").forEach(h => {
            const d = document.createElement("div");
            d.className = h.className;
            d.style.cssText = h.style.cssText;
            h.replaceWith(d);
        });
        ink.querySelectorAll(".visually-hidden").forEach(el => el.remove());
        row.appendChild(ink);
    });

    const crew = document.querySelector(".hx-crew");
    if (!crew) return;

    const tabs = [...crew.querySelectorAll("[role=tab]")];
    const panels = [...crew.querySelectorAll("[role=tabpanel]")];
    const media = crew.querySelector(".hx-crew-media");
    const slides = [...crew.querySelectorAll(".hp-slide")];
    const dots = [...crew.querySelectorAll(".hx-dots span")];
    const edge = crew.querySelector(".hp-edge");
    const WIPE = "cubic-bezier(.77, 0, .175, 1)";
    const OUT = "cubic-bezier(.23, 1, .32, 1)";
    const CURTAIN = 980;
    const EXIT = 260;
    const LEAVE = "cubic-bezier(.65, 0, .35, 1)";
    const HEAD_IN = 120;
    const WORDS_IN = 130;
    let current = Math.max(0, tabs.findIndex(tab => tab.getAttribute("aria-selected") === "true"));
    let layer = 2;
    let live = null;
    let timer = 0;

    panels.forEach(panel => {
        const p = panel.querySelector(".hx-p");
        if (!p) return;
        const text = p.textContent.replace(/\s+/g, " ").trim();
        const sr = document.createElement("span");
        sr.className = "visually-hidden";
        sr.textContent = text;
        const vis = document.createElement("span");
        vis.className = "hp-pi";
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

    const ghosts = slides.map(slide => {
        const ghost = slide.cloneNode(true);
        ghost.classList.remove("is-active", "is-shown");
        ghost.classList.add("hp-ghost");
        ghost.setAttribute("aria-hidden", "true");
        const copy = ghost.querySelector("img");
        copy.alt = "";
        copy.removeAttribute("srcset");
        copy.removeAttribute("src");
        slide.after(ghost);
        return ghost;
    });

    const mirror = (img, copy) => {
        if (!img.currentSrc) return;
        copy.removeAttribute("srcset");
        copy.removeAttribute("sizes");
        copy.loading = "eager";
        copy.decoding = "sync";
        copy.src = img.currentSrc;
    };

    const warm = () => slides.forEach((slide, i) => {
        const img = slide.querySelector("img");
        const copy = ghosts[i].querySelector("img");
        img.loading = "eager";
        if (img.complete && img.currentSrc) mirror(img, copy);
        else img.addEventListener("load", () => mirror(img, copy), { once: true });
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
    const ty = el => {
        const t = getComputedStyle(el).transform;
        if (!t || t === "none") return 0;
        const v = t.slice(t.indexOf("(") + 1, -1).split(",").map(parseFloat);
        return v.length === 16 ? v[13] : v[5];
    };
    const text = panel => ({
        head: panel.querySelector(".hp-mask > .et"),
        words: [...panel.querySelectorAll(".hp-w > span")],
        copy: panel.querySelector(".hp-pi"),
        cells: [...panel.querySelectorAll(".hx-cells > div")]
    });

    const setTabs = index => {
        tabs.forEach((tab, i) => {
            const on = i === index;
            tab.setAttribute("aria-selected", String(on));
            tab.tabIndex = on ? 0 : -1;
            dots[i].classList.toggle("is-active", on);
            slides[i].classList.toggle("is-active", on);
        });
    };

    const remaining = () => crew.getAnimations({ subtree: true }).reduce((max, a) => {
        const end = a.effect.getComputedTiming().endTime;
        const now = a.currentTime || 0;
        if (!isFinite(end) || !a.playbackRate) return max;
        const left = a.playbackRate < 0 ? now / -a.playbackRate : (end - now) / a.playbackRate;
        return Math.max(max, left);
    }, 0);

    const settle = () => {
        clearTimeout(timer);
        live = null;
        ghosts.forEach(ghost => {
            ghost.classList.remove("is-shown");
            ghost.style.zIndex = "";
            parts(ghost).forEach(el => {
                el.style.transform = "";
                el.style.scale = "";
                el.style.opacity = "";
            });
        });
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
        const ghost = ghosts[slides.indexOf(slide)];
        const from = parts(slide);
        const to = parts(ghost);
        from.forEach((el, i) => {
            const cs = getComputedStyle(el);
            to[i].style.transform = cs.transform === "none" ? "" : cs.transform;
            to[i].style.scale = cs.scale;
            to[i].style.opacity = cs.opacity;
        });
        ghost.style.zIndex = slide.style.zIndex;
        ghost.classList.add("is-shown");
    };

    const move = (el, y, to, duration, delay, easing) => {
        stop(el);
        el.animate([{ transform: `translate3d(0, ${y}px, 0)` }, { transform: `translate3d(0, ${to}, 0)` }], { duration, delay, easing: easing || OUT, fill: "both" });
    };

    const fade = (el, to, duration, delay) => {
        const cs = getComputedStyle(el);
        const o = parseFloat(cs.opacity);
        const y = ty(el);
        stop(el);
        el.animate([
            { opacity: o, transform: `translate3d(0, ${y}px, 0)` },
            { opacity: to, transform: `translate3d(0, ${to ? 0 : -8}px, 0)` }
        ], { duration, delay, easing: OUT, fill: "both" });
    };

    const swapText = (to, from) => {
        const panel = panels[to];
        const next = text(panel);
        const back = !panel.hidden;
        const down = back && next.head && ty(next.head) < -.5;
        const exit = down ? "110%" : "-110%";

        if (from !== to && !panels[from].hidden) {
            const old = panels[from];
            const prev = text(old);
            old.inert = true;
            old.classList.remove("is-active");
            if (prev.head) move(prev.head, ty(prev.head), exit, EXIT, 0, LEAVE);
            if (prev.copy) move(prev.copy, ty(prev.copy), exit, EXIT + 40, 0, LEAVE);
            prev.cells.forEach(cell => fade(cell, 0, 200, 0));
        }

        panels.forEach((other, i) => {
            if (i !== to && i !== from && !other.hidden) {
                other.inert = true;
                other.classList.remove("is-active");
            }
        });

        panel.hidden = false;
        panel.inert = false;
        panel.classList.add("is-active");
        const step = Math.min(14, 380 / Math.max(1, next.words.length));
        if (back) {
            if (next.head) move(next.head, ty(next.head), "0px", 760, 0);
            if (next.copy) move(next.copy, ty(next.copy), "0px", 700, 0);
            next.cells.forEach((cell, i) => fade(cell, 1, 520, i * 60));
        } else {
            stopDeep(panel);
            if (next.head) move(next.head, next.head.offsetHeight * 1.06, "0px", 900, HEAD_IN);
            next.words.forEach((w, i) => move(w, w.offsetHeight * 1.1, "0px", 820, WORDS_IN + i * step));
            next.cells.forEach((cell, i) => {
                cell.animate([
                    { opacity: 0, transform: "translate3d(0, 16px, 0)" },
                    { opacity: 1, transform: "translate3d(0, 0, 0)" }
                ], { duration: 700, delay: 300 + i * 80, easing: OUT, fill: "both" });
            });
        }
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
        swapText(index, from);
        clearTimeout(timer);
        timer = setTimeout(settle, remaining() + 40);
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
})();
