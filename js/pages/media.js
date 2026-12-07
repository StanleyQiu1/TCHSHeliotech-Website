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
    let heights = photos.map(photo => photo.offsetHeight);
    const last = photos.map(() => "");
    const warmed = photos.map(() => false);

    const measure = () => {
        viewport = window.innerHeight;
        heights = photos.map(photo => photo.offsetHeight);
        last.fill("");
    };

    const render = progress => {
        for (let index = 0; index < count; index++) {
            const start = index * slot - span * head;
            if (!warmed[index] && progress > start - span) {
                warmed[index] = true;
                const img = photos[index].firstElementChild;
                if (img.loading === "lazy") img.loading = "eager";
                if (img.decode) img.decode().catch(() => {});
            }
            const t = clamp((progress - start) / span);
            const y = viewport * 1.04 - t * (viewport * 1.04 + heights[index] * 1.04);
            const value = "translate3d(0," + y.toFixed(1) + "px,0)";
            if (last[index] === value) continue;
            last[index] = value;
            photos[index].style.transform = value;
        }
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
                measure();
                render(self.progress);
            }
        });
        render(trigger.progress);
    };

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", begin, { once: true });
    else begin();
})();
