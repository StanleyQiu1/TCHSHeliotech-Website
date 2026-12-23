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
        const gap = 0.16 * viewport;
        const lead = (wide <= 760 ? 0.65 : 0.5) * viewport;
        let bottom = -gap;

        photos.forEach((photo, index) => {
            const { w, h } = sizes[index];
            const x = edge * wide + drift[index % drift.length] * (wide - 2 * edge * wide - w);
            const y = bottom + gap;
            bottom = y + h;
            photo.style.setProperty("--lx", x.toFixed(1) + "px");
            photo.style.setProperty("--ty", (viewport + y - lead).toFixed(1) + "px");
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
