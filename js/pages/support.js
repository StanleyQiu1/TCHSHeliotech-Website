(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    document.querySelectorAll(".sp-faq-list").forEach(list => {
        list.classList.add("is-ready");
        list.querySelectorAll(".sp-q").forEach(item => {
            const button = item.querySelector(".sp-q-btn");
            if (!button) return;
            button.addEventListener("click", () => {
                const open = button.getAttribute("aria-expanded") !== "true";
                button.setAttribute("aria-expanded", String(open));
                item.classList.toggle("is-open", open);
            });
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
