(() => {
    const panels = [...document.querySelectorAll(".ab-panel")];
    if (!panels.length) return;
    const stacked = window.matchMedia("(max-width: 760px)");
    const activate = panel => {
        if (stacked.matches) return;
        panels.forEach(item => item.classList.toggle("is-active", item === panel));
    };
    panels.forEach(panel => {
        panel.addEventListener("pointerenter", event => {
            if (event.pointerType === "mouse") activate(panel);
        });
        panel.addEventListener("focusin", () => activate(panel));
        panel.addEventListener("click", event => {
            if (stacked.matches || panel.classList.contains("is-active")) return;
            event.preventDefault();
            activate(panel);
        });
    });
})();

(() => {
    const gsap = window.gsap;
    if (!gsap || !window.ScrollTrigger || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const quotes = [...document.querySelectorAll(".ab-quote blockquote p")];
    if (!quotes.length) return;
    const split = p => {
        if (!p.dataset.text) p.dataset.text = p.textContent;
        p.textContent = "";
        p.dataset.text.split(" ").forEach((word, i) => {
            if (i) p.append(" ");
            const span = document.createElement("span");
            span.className = "ab-w";
            span.textContent = word;
            p.append(span);
        });
        return p.querySelectorAll(".ab-w");
    };
    gsap.matchMedia().add("(max-width: 760px)", () => {
        quotes.forEach(p => {
            gsap.fromTo(split(p), { opacity: .2 }, {
                opacity: 1,
                stagger: .1,
                ease: "none",
                scrollTrigger: { trigger: p, start: "top 85%", end: "bottom 55%", scrub: .3 }
            });
        });
        return () => quotes.forEach(p => { p.textContent = p.dataset.text; });
    });
})();
