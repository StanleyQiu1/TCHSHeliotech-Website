(() => {
    const root = document.documentElement;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const reveals = [...document.querySelectorAll("[data-hp-reveal]")];
    const reveal = el => el.classList.add("is-in");
    if (reduce || !root.classList.contains("hp-js") || !("IntersectionObserver" in window)) {
        reveals.forEach(reveal);
    } else {
        const io = new IntersectionObserver(entries => {
            const hits = entries.filter(entry => entry.isIntersecting).map(entry => entry.target);
            hits.sort((a, b) => reveals.indexOf(a) - reveals.indexOf(b));
            hits.filter(el => el.classList.contains("hp-stat")).forEach((el, k) => el.style.setProperty("--i", String(k)));
            hits.forEach(el => {
                io.unobserve(el);
                const img = el.matches(".hp-spec-media") && el.querySelector("img");
                if (!img || !img.decode) return reveal(el);
                img.decode().catch(() => {}).then(() => reveal(el));
            });
        }, { threshold: .22, rootMargin: "0px 0px -6% 0px" });
        reveals.forEach(el => io.observe(el));
    }
    window.hpReady = true;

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

    const gsap = window.gsap;
    const motion = !!gsap && !reduce;
    const tabs = [...crew.querySelectorAll("[role=tab]")];
    const panels = [...crew.querySelectorAll("[role=tabpanel]")];
    const media = crew.querySelector(".hx-crew-media");
    const dots = [...crew.querySelectorAll(".hx-dots span")];
    const CURTAIN = .9;
    const WIPE = "power4.out";
    const DRIFT = -50;
    const EXIT = .08;
    const OUT = "expo.out";
    const LEAVE = "power2.inOut";
    let current = Math.max(0, tabs.findIndex(tab => tab.getAttribute("aria-selected") === "true"));
    let tl = null;
    let token = 0;
    let z = 1;
    let shown = new Set([current]);

    const slides = [...crew.querySelectorAll(".hp-slide")].map(slide => {
        const cut = document.createElement("span");
        cut.className = "hp-cut";
        cut.setAttribute("aria-hidden", "true");
        slide.appendChild(cut);
        const img = slide.querySelector("img");
        img.loading = "eager";
        return { slide, inner: slide.querySelector(".hp-slide-in"), img, shade: slide.querySelector(".hp-shade"), cut, dir: 1 };
    });
    const ready = s => s.img.complete && s.img.naturalWidth > 0;
    slides.forEach((s, i) => {
        const mark = () => s.slide.classList.add("is-ready");
        if (ready(s)) return mark();
        if (!gsap) return s.img.addEventListener("load", mark, { once: true });
        s.img.addEventListener("load", () => gsap.to(s.img, {
            opacity: 1,
            duration: .4,
            ease: "power1.out",
            onComplete: () => {
                mark();
                if (!tl && current === i) settle();
            }
        }), { once: true });
    });

    const text = panels.map(panel => {
        const p = panel.querySelector(".hx-p");
        const words = p.textContent.replace(/\s+/g, " ").trim();
        const sr = document.createElement("span");
        sr.className = "visually-hidden";
        sr.textContent = words;
        const clip = document.createElement("span");
        clip.className = "hp-pclip";
        clip.setAttribute("aria-hidden", "true");
        const vis = document.createElement("span");
        vis.className = "hp-pi";
        words.split(" ").forEach((word, i) => {
            const w = document.createElement("span");
            w.className = "hp-w";
            const inner = document.createElement("span");
            inner.textContent = word;
            w.appendChild(inner);
            if (i) vis.appendChild(document.createTextNode(" "));
            vis.appendChild(w);
        });
        clip.appendChild(vis);
        p.replaceChildren(sr, clip);
        return {
            panel,
            head: panel.querySelector(".hp-mask > .et"),
            copy: vis,
            words: [...vis.querySelectorAll(".hp-w > span")],
            cells: [...panel.querySelectorAll(".hx-cells > div")]
        };
    });

    const setTabs = index => {
        tabs.forEach((tab, i) => {
            const on = i === index;
            tab.setAttribute("aria-selected", String(on));
            tab.tabIndex = on ? 0 : -1;
            if (dots[i]) dots[i].classList.toggle("is-active", on);
            slides[i].slide.classList.toggle("is-active", on);
        });
    };

    const hidePanel = t => {
        if (gsap) gsap.killTweensOf([t.head, t.copy, ...t.words, ...t.cells]);
        t.panel.hidden = true;
        t.panel.inert = false;
        t.panel.classList.remove("is-active");
    };

    const settle = () => {
        if (tl) tl.kill();
        tl = null;
        text.forEach((t, i) => {
            if (i !== current) return hidePanel(t);
            if (gsap) {
                gsap.killTweensOf([t.head, t.copy, ...t.words, ...t.cells]);
                gsap.set([t.head, t.copy, ...t.words], { yPercent: 0 });
                gsap.set(t.cells, { opacity: 1, y: 0 });
            }
            t.panel.hidden = false;
            t.panel.inert = false;
            t.panel.classList.add("is-active");
        });
        if (!gsap) return;
        const s = slides[current];
        if (!ready(s)) {
            gsap.set(s.img, { opacity: 0 });
            gsap.set([s.slide, s.inner, s.img], { xPercent: 0, scale: 1 });
            gsap.set([s.shade, s.cut], { opacity: 0 });
            gsap.set(s.slide, { opacity: 1, zIndex: ++z });
            shown.add(current);
            return;
        }
        z = 1;
        shown = new Set([current]);
        slides.forEach((u, i) => {
            const on = i === current;
            gsap.set(u.slide, { xPercent: 0, opacity: on ? 1 : 0, zIndex: on ? 1 : 0 });
            gsap.set([u.inner, u.img], { xPercent: 0, scale: 1 });
            gsap.set(u.img, { opacity: 1 });
            gsap.set([u.shade, u.cut], { opacity: 0 });
        });
    };

    const seen = t => t.panel.hidden ? 0 : 1 - Math.min(1, Math.abs(gsap.getProperty(t.head, "yPercent")) / 100);

    const swapPhoto = (index, dir) => {
        const s = slides[index];
        const zOf = i => Number(gsap.getProperty(slides[i].slide, "zIndex")) || 0;
        const list = [...shown].sort((a, b) => zOf(a) - zOf(b));
        if (!shown.has(index)) {
            const top = slides[list[list.length - 1]];
            s.dir = dir;
            s.cut.style.left = dir > 0 ? "0" : "auto";
            s.cut.style.right = dir > 0 ? "auto" : "0";
            gsap.set(s.slide, { opacity: 1, zIndex: ++z, xPercent: dir * 100 });
            gsap.set(s.inner, { xPercent: 0 });
            gsap.set(s.img, { xPercent: dir * DRIFT, scale: 1.08, opacity: ready(s) ? 1 : 0 });
            gsap.set(s.shade, { opacity: 0 });
            gsap.set(s.cut, { opacity: 1 });
            shown.add(index);
            tl.to(top.inner, { xPercent: dir * -9, duration: CURTAIN, ease: WIPE }, 0);
            tl.to(top.shade, { opacity: .6, duration: CURTAIN, ease: WIPE }, 0);
        } else {
            list.slice(list.indexOf(index) + 1).forEach(i => {
                const u = slides[i];
                tl.set(u.cut, { opacity: 1 }, 0);
                tl.to(u.slide, { xPercent: u.dir * 100, duration: CURTAIN * .8, ease: WIPE }, 0);
                tl.to(u.img, { xPercent: u.dir * DRIFT, duration: CURTAIN * .8, ease: WIPE }, 0);
            });
        }
        tl.to(s.slide, { xPercent: 0, duration: CURTAIN, ease: WIPE }, 0);
        tl.to(s.img, { xPercent: 0, duration: CURTAIN, ease: WIPE }, 0);
        tl.to(s.img, { scale: 1, duration: CURTAIN + .3, ease: WIPE }, 0);
        tl.to(s.inner, { xPercent: 0, duration: CURTAIN, ease: WIPE }, 0);
        tl.to(s.shade, { opacity: 0, duration: CURTAIN * .8, ease: "power2.out" }, 0);
        tl.to(s.cut, { opacity: 0, duration: .3, ease: "none" }, CURTAIN * .4);
    };

    const swapText = index => {
        const next = text[index];
        const others = text.filter((t, i) => i !== index && !t.panel.hidden);
        const out = others.reduce((best, t) => !best || seen(t) > seen(best) ? t : best, null);
        others.forEach(t => { if (t !== out) hidePanel(t); });

        const above = !next.panel.hidden && gsap.getProperty(next.head, "yPercent") < -1;
        if (out) {
            const away = above || gsap.getProperty(out.head, "yPercent") > 1 ? 110 : -110;
            out.panel.inert = true;
            out.panel.classList.remove("is-active");
            tl.to([out.head, out.copy], { yPercent: away, duration: .26, ease: LEAVE }, EXIT);
            tl.to(out.cells, { opacity: 0, y: -8, duration: .2, ease: "power2.out" }, EXIT);
            tl.call(() => hidePanel(out), null, EXIT + .3);
        }

        const cold = next.panel.hidden;
        if (cold) {
            gsap.set(next.head, { yPercent: 106 });
            gsap.set(next.copy, { yPercent: 0 });
            gsap.set(next.words, { yPercent: 110 });
            gsap.set(next.cells, { opacity: 0, y: 16 });
        }
        next.panel.hidden = false;
        next.panel.inert = false;
        next.panel.classList.add("is-active");
        const step = Math.min(.014, .38 / Math.max(1, next.words.length));
        const lag = out ? EXIT + .12 : 0;
        tl.to(next.head, { yPercent: 0, duration: .9, ease: OUT }, out ? lag : cold ? .12 : 0);
        tl.to(next.copy, { yPercent: 0, duration: .7, ease: OUT }, lag);
        tl.to(next.words, { yPercent: 0, duration: .82, ease: OUT, stagger: cold ? step : 0 }, cold ? (out ? EXIT + .16 : .12) : lag);
        tl.to(next.cells, { opacity: 1, y: 0, duration: .7, ease: OUT, stagger: .08 }, cold ? .3 : 0);
    };

    const go = (index, dir) => {
        if (tl) tl.kill();
        tl = gsap.timeline({ onComplete: settle });
        swapPhoto(index, dir);
        swapText(index);
    };

    const select = (index, focus, forced) => {
        if (focus) tabs[index].focus();
        if (index === current) return;
        const from = current;
        current = index;
        setTabs(index);
        const run = ++token;
        if (!motion) return settle();
        const dir = forced || (index > from ? 1 : -1);
        const img = slides[index].img;
        if (shown.has(index) || !img.decode) return go(index, dir);
        Promise.race([img.decode().catch(() => {}), new Promise(done => setTimeout(done, 150))]).then(() => {
            if (run === token) go(index, dir);
        });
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
