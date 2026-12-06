(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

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
