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
