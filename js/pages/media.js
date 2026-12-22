(() => {
    "use strict";

    const fly = document.querySelector(".md-fly");
    if (!fly) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced || document.documentElement.classList.contains("md-static")) {
        document.documentElement.classList.add("md-static");
        return;
    }

    const photos = [...fly.querySelectorAll(".md-fly-photo")];
    const edge = 0.04;
    const drift = [0, 1, 0.16, 0.84, 0.3, 0.7, 0.08, 0.92, 0.22, 0.78];
    const centre = [0.44, 0.56, 0.5, 0.4, 0.6];
    const give = 0.3;
    const hold = -1;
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
        const gap = (wide <= 760 ? 0.3 : 0.4) * Math.ceil(Math.max(...(tall.length ? tall : sizes.map(size => size.w))));
        const step = gap * 0.2;
        const lead = (wide <= 760 ? 0.65 : 0.5) * viewport;
        const ends = [];
        const placed = [];
        let floor = 0;
        let bottom = 0;

        photos.forEach((photo, index) => {
            const { w, h } = sizes[index];
            const room = wide - 2 * edge * wide - w;
            const turn = index % drift.length;
            const order = drift.slice(turn).concat(drift.slice(0, turn));
            const middle = index % 4 === 2 && h < viewport - 2 * gap - 20;
            const options = (middle ? [centre[index % centre.length]] : order).map(part => {
                const x = edge * wide + part * room;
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
            const least = Math.min(...options.map(option => option.y));
            const pick = options.find(option => option.y <= least + gap * give);
            photo.style.zIndex = middle ? "2" : "";
            placed.push(pick);
            floor = pick.y;
            bottom = Math.max(bottom, pick.y + pick.h);
            ends.push(pick.y + pick.h);
            ends.sort((first, second) => second - first);
            ends.length = Math.min(ends.length, 3);
            photo.style.setProperty("--lx", pick.x.toFixed(1) + "px");
            photo.style.setProperty("--ty", (viewport + pick.y - lead).toFixed(1) + "px");
        });

        fly.style.setProperty("--fly-h", (2 * viewport + bottom - lead + hold * viewport).toFixed(0) + "px");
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
        }, { rootMargin: "50% 0px 50% 0px" });
        photos.forEach(photo => seen.observe(photo));
    };

    const grow = () => {
        const HX = window.HX;
        const net = window.HXNet || null;
        if (!HX || !HX.gsap || !HX.ScrollTrigger || (net && net.lite)) return;
        photos.forEach(photo => {
            HX.gsap.fromTo(photo, { scale: 0.75 }, {
                scale: 1,
                ease: "none",
                scrollTrigger: { trigger: photo, start: "0% 100%", end: "100% 0%", scrub: 0.25 }
            });
        });
    };

    const begin = () => {
        place();
        warm();
        grow();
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
