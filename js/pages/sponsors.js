(() => {
    const why = document.querySelector("[data-why]");
    if (why && !window.matchMedia("(prefers-reduced-motion: reduce)").matches && "IntersectionObserver" in window) {
        const rows = [...why.querySelectorAll(".sp-why-row:not(.sp-why-cols)")];
        why.classList.add("is-live");
        const spotlight = new IntersectionObserver(entries => {
            entries.forEach(entry => entry.target.classList.toggle("is-active", entry.isIntersecting));
        }, { rootMargin: "-49% 0px -49% 0px" });
        rows.forEach(row => spotlight.observe(row));
    }

    const table = document.querySelector(".sp-matrix");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (!reduced && "IntersectionObserver" in window) {
        const targets = [...document.querySelectorAll(".sp-lead-media, .sp-cta-media")];
        if (table && window.matchMedia("(min-width: 901px)").matches) {
            table.querySelectorAll("td.is-new").forEach(cell => {
                cell.style.setProperty("--d", `${(cell.cellIndex - 1) * 90}ms`);
            });
            targets.push(table);
        }
        const armed = targets.filter(el => el.getBoundingClientRect().top > window.innerHeight);
        const observer = new IntersectionObserver(entries => {
            entries.forEach(entry => {
                if (!entry.isIntersecting && entry.boundingClientRect.top > 0) return;
                entry.target.classList.add("is-in");
                observer.unobserve(entry.target);
            });
        }, { threshold: 0, rootMargin: "0px 0px -80px 0px" });
        armed.forEach(el => {
            el.classList.add("is-armed");
            observer.observe(el);
        });
    }

    if (!table || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    let current = "";
    table.addEventListener("pointerover", event => {
        const cell = event.target.closest("td, thead th");
        const index = cell ? cell.cellIndex : 0;
        const next = index > 0 ? String(index) : "";
        if (next === current) return;
        current = next;
        if (next) table.dataset.col = next;
        else delete table.dataset.col;
    });
    table.addEventListener("pointerleave", () => {
        current = "";
        delete table.dataset.col;
    });
})();
