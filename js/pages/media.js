(() => {
    "use strict";

    const fly = document.querySelector(".md-fly");
    if (!fly) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
        document.documentElement.classList.add("md-static");
        return;
    }

    const photos = [...fly.querySelectorAll(".md-fly-photo")];
    const edge = 0.04;
    const lean = 0.015;
    const hold = 0.6;
    let width = 0;
    let height = 0;

    const place = () => {
        const viewport = window.innerHeight;
        const wide = window.innerWidth;
        if (wide === width && Math.abs(viewport - height) < 120) return;
        width = wide;
        height = viewport;

        const sizes = photos.map(photo => ({ w: photo.offsetWidth, h: photo.offsetHeight }));
        const tall = sizes.filter(size => size.h > size.w).map(size => size.w);
        const gap = Math.ceil(Math.max(...(tall.length ? tall : sizes.map(size => size.w))));
        const step = gap * 0.6;
        const ends = [];
        const placed = [];
        let floor = 0;
        let bottom = 0;

        photos.forEach((photo, index) => {
            const { w, h } = sizes[index];
            const slack = (index % 3) * lean * wide;
            const options = [index % 2, 1 - (index % 2)].map(lane => {
                const x = lane === 0 ? edge * wide + slack : wide - edge * wide - slack - w;
                let y = Math.max(floor + (placed.length ? step : 0), ends.length > 2 ? ends[2] + viewport + 1 : 0);
                let moved = true;
                while (moved) {
                    moved = false;
                    for (const other of placed) {
                        const across = x < other.x + other.w + gap && x + w + gap > other.x;
                        const along = y < other.y + other.h + gap && y + h + gap > other.y;
                        if (across && along) {
                            y = other.y + other.h + gap;
                            moved = true;
                        }
                    }
                }
                return { x, y, w, h };
            });
            const pick = options[1].y < options[0].y - 1 ? options[1] : options[0];
            placed.push(pick);
            floor = pick.y;
            bottom = Math.max(bottom, pick.y + pick.h);
            ends.push(pick.y + pick.h);
            ends.sort((first, second) => second - first);
            ends.length = Math.min(ends.length, 3);
            photo.style.setProperty("--lx", pick.x.toFixed(1) + "px");
            photo.style.setProperty("--ty", (viewport + pick.y).toFixed(1) + "px");
        });

        fly.style.setProperty("--fly-h", (2 * viewport + bottom + hold * viewport).toFixed(0) + "px");
    };

    const warm = () => {
        if (!("IntersectionObserver" in window)) {
            photos.forEach(photo => { photo.firstElementChild.loading = "eager"; });
            return;
        }
        const seen = new IntersectionObserver(entries => {
            for (const entry of entries) {
                if (!entry.isIntersecting) continue;
                const img = entry.target.firstElementChild;
                if (img.loading === "lazy") img.loading = "eager";
                if (img.decode) img.decode().catch(() => {});
                seen.unobserve(entry.target);
            }
        }, { rootMargin: "100% 0px 100% 0px" });
        photos.forEach(photo => seen.observe(photo));
    };

    const begin = () => {
        place();
        warm();
        let timer = 0;
        window.addEventListener("resize", () => {
            clearTimeout(timer);
            timer = setTimeout(place, 150);
        });
        window.addEventListener("load", () => {
            width = 0;
            place();
            if (window.ScrollTrigger) window.ScrollTrigger.refresh();
        }, { once: true });
    };

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", begin, { once: true });
    else begin();
})();
