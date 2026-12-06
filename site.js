(() => {
    "use strict";

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));

    const header = document.querySelector(".site-header");
    const sunrise = document.querySelector(".sunrise");
    const shrinkers = [...document.querySelectorAll(".shrink-frame")];
    const brighteners = [...document.querySelectorAll(".brighten")].map(el => {
        const words = el.textContent.trim().split(/\s+/);
        el.innerHTML = words.map(word => `<span class="w">${word}</span>`).join(" ");
        return { el, words: [...el.querySelectorAll(".w")] };
    });

    const currentFile = decodeURIComponent(location.pathname.split("/").pop() || "index.html").toLowerCase();
    document.querySelectorAll("#navigation a").forEach(link => {
        const target = decodeURIComponent(link.getAttribute("href") || "").split("#")[0].toLowerCase();
        if (target && target === currentFile) link.setAttribute("aria-current", "page");
    });

    function progressThrough(element) {
        const rect = element.getBoundingClientRect();
        const travel = rect.height - window.innerHeight;
        if (travel <= 0) return 0;
        return clamp(-rect.top / travel);
    }

    function update() {
        frame = 0;

        if (header) header.classList.toggle("is-scrolled", window.scrollY > 24);

        if (reducedMotion) return;

        if (sunrise) sunrise.style.setProperty("--p", progressThrough(sunrise).toFixed(4));

        shrinkers.forEach(frameEl => {
            const sticky = frameEl.querySelector(".shrink-sticky");
            if (sticky) sticky.style.setProperty("--s", progressThrough(frameEl).toFixed(4));
        });

        const viewport = window.innerHeight;
        brighteners.forEach(({ el, words }) => {
            const rect = el.getBoundingClientRect();
            const amount = clamp((viewport * .85 - rect.top) / (rect.height + viewport * .3));
            const lit = Math.round(amount * words.length);
            words.forEach((word, index) => word.classList.toggle("lit", index < lit));
        });
    }

    let frame = 0;
    const schedule = () => {
        if (!frame) frame = requestAnimationFrame(update);
    };

    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    update();

    const revealTargets = document.querySelectorAll(".reveal-lines, .fade-up");

    if (reducedMotion || !("IntersectionObserver" in window)) {
        revealTargets.forEach(el => el.classList.add("is-in"));
        return;
    }

    const observer = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            if (!entry.isIntersecting) return;
            entry.target.classList.add("is-in");
            observer.unobserve(entry.target);
        });
    }, { threshold: .2, rootMargin: "0px 0px -6% 0px" });

    revealTargets.forEach(el => observer.observe(el));
})();
