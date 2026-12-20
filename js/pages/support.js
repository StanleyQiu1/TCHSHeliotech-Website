(() => {
    const table = document.querySelector("[data-why]");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!table || reduced || !("IntersectionObserver" in window)) return;
    const rows = [...table.querySelectorAll(".sp-why-row:not(.sp-why-cols)")];
    table.classList.add("is-live");
    const observer = new IntersectionObserver(entries => {
        entries.forEach(entry => entry.target.classList.toggle("is-active", entry.isIntersecting));
    }, { rootMargin: "-38% 0px -38% 0px" });
    rows.forEach(row => observer.observe(row));

    const matrix = document.querySelector(".sp-matrix");
    if (!matrix) return;
    matrix.querySelectorAll("td.is-new").forEach(cell => {
        cell.style.setProperty("--d", `${(cell.cellIndex - 1) * 90}ms`);
    });
    if (matrix.getBoundingClientRect().top <= window.innerHeight) return;
    matrix.classList.add("is-armed");
    const reveal = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            if (!entry.isIntersecting && entry.boundingClientRect.top > 0) return;
            entry.target.classList.add("is-in");
            reveal.unobserve(entry.target);
        });
    }, { threshold: .2 });
    reveal.observe(matrix);
})();
