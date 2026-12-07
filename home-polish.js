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
    window.hpReady = true;

    document.querySelectorAll("#systems .result-row").forEach(row => {
        const ink = document.createElement("div");
        ink.className = "hp-ink";
        ink.setAttribute("aria-hidden", "true");
        [...row.children].forEach(cell => ink.appendChild(cell.cloneNode(true)));
        ink.querySelectorAll("h3").forEach(h => {
            const d = document.createElement("div");
            d.className = h.className;
            d.style.cssText = h.style.cssText;
            h.replaceWith(d);
        });
        ink.querySelectorAll(".visually-hidden").forEach(el => el.remove());
        row.appendChild(ink);
    });
})();
