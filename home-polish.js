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
            hits.filter(el => el.classList.contains("hp-sub")).forEach((el, k) => el.style.setProperty("--i", String(k)));
            hits.forEach(el => {
                io.unobserve(el);
                const img = el.matches(".hp-spec-media") && el.querySelector("img");
                if (!img || !img.decode) return reveal(el);
                img.decode().catch(() => {}).then(() => reveal(el));
            });
        }, { threshold: .22, rootMargin: "0px 0px -6% 0px" });
        reveals.forEach(el => io.observe(el));
    }
    const champion = document.querySelector(".page-home :is(.rs, .hl-sponsors) + .hx-head .hx-h");
    const { gsap, ScrollTrigger } = window;
    if (champion && !reduce && gsap && ScrollTrigger) {
        gsap.registerPlugin(ScrollTrigger);
        gsap.fromTo(champion, { y: 70, opacity: 1 }, {
            y: 190,
            opacity: 0,
            ease: "none",
            scrollTrigger: {
                trigger: champion,
                start: "top 42%",
                end: "top 4%",
                scrub: true
            }
        });
    }
    window.hpReady = true;
})();
