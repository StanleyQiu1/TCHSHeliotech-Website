(() => {
    const abouts = [...document.querySelectorAll(".sp-about")];
    const hovers = window.matchMedia("(hover: hover) and (pointer: fine) and (min-width: 1200px)");
    const closeAbouts = keep => abouts.forEach(about => {
        if (about !== keep) about.open = false;
    });
    let tucked = false;
    document.querySelector(".sp-names:has(.sp-about)")?.addEventListener("pointerleave", () => {
        tucked = false;
    });
    abouts.forEach(about => {
        const entry = about.parentElement;
        let timer;
        let openedAt = 0;
        const set = (open, wait) => {
            clearTimeout(timer);
            timer = setTimeout(() => {
                if (open) closeAbouts(about);
                if (open && !about.open) openedAt = performance.now();
                about.open = open;
            }, wait);
        };
        entry.addEventListener("pointerenter", event => {
            if (hovers.matches && event.pointerType === "mouse" && !tucked) set(true, 120);
        });
        entry.addEventListener("pointerleave", event => {
            if (hovers.matches && event.pointerType === "mouse") set(false, 160);
        });
        about.firstElementChild.addEventListener("click", event => {
            if (!hovers.matches || !event.detail) return;
            event.preventDefault();
            tucked = about.open && performance.now() - openedAt > 400;
            set(!tucked, 0);
        });
        about.addEventListener("focusout", event => {
            if (event.relatedTarget && !about.contains(event.relatedTarget)) about.open = false;
        });
    });
    document.addEventListener("keydown", event => {
        if (event.key === "Escape") closeAbouts();
    });
    document.addEventListener("pointerdown", event => {
        if (!event.target.closest(".sp-about")) closeAbouts();
    });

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
