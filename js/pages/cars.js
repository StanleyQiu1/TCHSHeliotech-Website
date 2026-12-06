(() => {
    "use strict";

    document.querySelectorAll(".cars-tour").forEach(tour => {
        const left = [...tour.querySelectorAll(".model-story-left")];
        if (!left.length || !("MutationObserver" in window)) return;
        const sync = () => tour.classList.toggle("is-left", left.some(step => step.classList.contains("is-active")));
        const watch = new MutationObserver(sync);
        left.forEach(step => watch.observe(step, { attributes: true, attributeFilter: ["class"] }));
        sync();
    });
})();

(() => {
    "use strict";

    const cars = [...document.querySelectorAll(".cars-car")];
    if (!cars.length) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!("IntersectionObserver" in window)) return;

    document.documentElement.classList.add("cars-js");

    const observer = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            if (!entry.isIntersecting) return;
            entry.target.classList.add("is-in");
            observer.unobserve(entry.target);
        });
    }, { threshold: .25, rootMargin: "0px 0px -6% 0px" });

    cars.forEach(car => observer.observe(car));
})();
