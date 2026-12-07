(() => {
    "use strict";

    const fly = document.querySelector(".md-fly");
    if (!fly) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const clamp = value => Math.min(1, Math.max(0, value));
    const photos = [...fly.querySelectorAll(".md-fly-photo")];
    const count = photos.length;
    const span = 0.14;
    const head = 0.4;
    const tail = 0.5;
    const slot = (1 + (head - tail) * span) / Math.max(1, count - 1);
    let viewport = window.innerHeight;

    const render = progress => {
        photos.forEach((photo, index) => {
            const start = index * slot - span * head;
            const img = photo.firstElementChild;
            if (progress > start - span && img.loading === "lazy") img.loading = "eager";
            const t = clamp((progress - start) / span);
            const y = viewport * 1.04 - t * (viewport * 1.04 + photo.offsetHeight * 1.04);
            const value = y.toFixed(1) + "px";
            if (photo.dataset.y === value) return;
            photo.dataset.y = value;
            photo.style.setProperty("--y", value);
        });
    };

    const begin = () => {
        const { ScrollTrigger } = window;
        if (reduced || !ScrollTrigger) {
            document.documentElement.classList.add("md-static");
            return;
        }
        const trigger = ScrollTrigger.create({
            trigger: fly,
            start: "top top",
            end: "bottom bottom",
            onUpdate: self => render(self.progress),
            onRefresh: self => {
                viewport = window.innerHeight;
                render(self.progress);
            }
        });
        render(trigger.progress);
    };

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", begin, { once: true });
    else begin();
})();
