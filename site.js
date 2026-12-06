(() => {
    "use strict";

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const scrollTimelines = window.CSS && CSS.supports("animation-timeline: view()");
    const clamp = value => Math.min(1, Math.max(0, value));

    const header = document.querySelector(".site-header");
    const sunrise = document.querySelector(".sunrise");
    const shrinkFrames = [...document.querySelectorAll(".shrink-frame")];

    const currentFile = decodeURIComponent(location.pathname.split("/").pop() || "index.html").toLowerCase();
    document.querySelectorAll("#navigation a").forEach(link => {
        const target = decodeURIComponent(link.getAttribute("href") || "").split("#")[0].toLowerCase();
        if (target && target === currentFile) link.setAttribute("aria-current", "page");
    });

    document.querySelectorAll(".brighten").forEach(el => {
        const words = el.textContent.trim().split(/\s+/);
        el.innerHTML = words.map((word, index) => `<span class="w" style="--wi:${index}">${word}</span>`).join(" ");
    });

    if (header) {
        const sentinel = document.createElement("div");
        sentinel.setAttribute("aria-hidden", "true");
        sentinel.style.cssText = "position:absolute;top:0;left:0;width:1px;height:24px;pointer-events:none";
        document.body.prepend(sentinel);
        new IntersectionObserver(([entry]) => {
            header.classList.toggle("is-scrolled", !entry.isIntersecting);
        }).observe(sentinel);
    }

    if (!reducedMotion && !scrollTimelines) {
        const progressThrough = element => {
            const rect = element.getBoundingClientRect();
            const travel = rect.height - window.innerHeight;
            return travel > 0 ? clamp(-rect.top / travel) : 0;
        };

        let frame = 0;
        const update = () => {
            frame = 0;
            const travel = document.documentElement.scrollHeight - window.innerHeight;
            document.documentElement.style.setProperty("--day", (travel > 0 ? clamp(window.scrollY / travel) : 0).toFixed(4));
            if (sunrise) sunrise.style.setProperty("--p", progressThrough(sunrise).toFixed(4));
            shrinkFrames.forEach(el => el.style.setProperty("--s", progressThrough(el).toFixed(4)));
        };

        const schedule = () => {
            if (!frame) frame = requestAnimationFrame(update);
        };

        window.addEventListener("scroll", schedule, { passive: true });
        window.addEventListener("resize", schedule);
        update();
    }

    const revealTargets = document.querySelectorAll(".reveal-lines, .fade-up, .brighten");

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
    }, { threshold: .25, rootMargin: "0px 0px -8% 0px" });

    revealTargets.forEach(el => observer.observe(el));
})();
