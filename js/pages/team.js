(() => {
    const list = document.querySelector(".tm-fold");
    if (!list) return;
    const rows = [...list.querySelectorAll(".tm-fold-row")];
    const net = window.HXNet || null;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const stops = [
        [0, [2, 8, 23]],
        [.18, [4, 16, 51]],
        [.45, [7, 29, 92]],
        [.72, [12, 47, 143]],
        [.92, [15, 63, 181]],
        [1, [24, 70, 194]]
    ];
    const shades = [.3, .55, .8];
    let media = null;

    const tint = at => {
        const spot = Math.min(1, Math.max(0, at));
        const next = stops.findIndex(stop => stop[0] >= spot);
        if (next <= 0) return `rgb(${stops[0][1].join(", ")})`;
        const [from, low] = stops[next - 1];
        const [to, high] = stops[next];
        const mix = (spot - from) / (to - from);
        return `rgb(${low.map((value, index) => Math.round(value + (high[index] - value) * mix)).join(", ")})`;
    };

    const paint = () => {
        const main = list.closest("main");
        if (!main) return;
        const frame = main.getBoundingClientRect();
        const top = list.getBoundingClientRect().top - frame.top;
        rows.forEach(row => {
            const from = tint((top + row.offsetTop) / frame.height);
            const to = tint((top + row.offsetTop + row.offsetHeight) / frame.height);
            row.style.background = `linear-gradient(180deg, ${from}, ${to})`;
        });
    };

    const fold = () => {
        const { gsap } = window.HX;
        paint();
        const timeline = gsap.timeline({
            scrollTrigger: {
                trigger: list,
                start: "25% 100%",
                end: "112.5% 100%",
                scrub: true,
                onRefresh: paint
            }
        });
        rows.slice(1).forEach((row, index) => {
            const step = index + 1;
            timeline.fromTo(row, { yPercent: -100 * step, rotate: -5 * step }, { yPercent: 0, rotate: 0, ease: "power1.out", duration: 1 }, 0);
            timeline.fromTo(row, { "--shade": shades[index] }, { "--shade": 0, ease: "none", duration: .75 }, 0);
        });
        return () => rows.forEach(row => row.style.removeProperty("background"));
    };

    const start = () => {
        const HX = window.HX;
        if (reduced || !HX || !HX.gsap || !HX.ScrollTrigger || (net && net.lite)) return;
        media = HX.gsap.matchMedia();
        media.add("(min-width: 992px)", fold);
        if (net) net.onChange(state => {
            if (state.lite && media) {
                media.revert();
                media = null;
            }
        });
    };

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
    else start();
})();
