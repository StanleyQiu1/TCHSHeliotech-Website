(() => {
    "use strict";

    const section = document.querySelector(".rs");
    if (!section) return;

    const rows = [...section.querySelectorAll(".rs-row")];
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const clamp = value => Math.min(1, Math.max(0, value));
    const last = Math.max(1, rows.length - 1);

    const setStatic = () => document.documentElement.classList.add("rs-static");

    const render = progress => {
        const focus = clamp(progress) * last;
        rows.forEach((row, index) => {
            const gap = Math.abs(focus - index);
            const e = Math.round(clamp(1.3 - gap * 2.2) * 1000) / 1000;
            if (row.dataset.e === String(e)) return;
            row.dataset.e = String(e);
            row.style.setProperty("--e", e);
            row.style.setProperty("--s", Math.round((1 - e) * 1000) / 1000);
        });
    };

    const start = () => {
        const { gsap, ScrollTrigger } = window;
        if (reduced || !gsap || !ScrollTrigger) {
            setStatic();
            return;
        }
        const trigger = ScrollTrigger.create({
            trigger: section,
            start: "top top",
            end: "bottom bottom",
            onUpdate: self => render(self.progress),
            onRefresh: self => render(self.progress)
        });
        render(trigger.progress);
    };

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
    else start();
})();
