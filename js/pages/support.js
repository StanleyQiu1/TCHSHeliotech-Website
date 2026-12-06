(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    document.querySelectorAll(".sp-tier").forEach(row => {
        const link = row.querySelector(".sp-tier-link");
        if (!link) return;
        row.addEventListener("click", event => {
            if (event.target.closest("a")) return;
            if (String(window.getSelection())) return;
            link.click();
        });
    });

    const targets = [...document.querySelectorAll("[data-sp-reveal]")];
    if (reduce || !("IntersectionObserver" in window)) return;

    const observer = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            if (!entry.isIntersecting) return;
            entry.target.classList.add("is-in");
            observer.unobserve(entry.target);
        });
    }, { threshold: .2, rootMargin: "0px 0px -6% 0px" });

    targets.forEach(target => {
        const rect = target.getBoundingClientRect();
        if (rect.top < window.innerHeight && rect.bottom > 0) return;
        target.classList.add("is-armed");
        observer.observe(target);
    });
})();
