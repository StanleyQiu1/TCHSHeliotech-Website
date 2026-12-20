(() => {
    const list = document.querySelector(".tm-fold");
    if (!list) return;
    const rows = [...list.querySelectorAll(".tm-fold-row")];
    const net = window.HXNet || null;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const shades = [.3, .55, .8];
    let media = null;

    const fold = () => {
        const { gsap } = window.HX;
        const timeline = gsap.timeline({
            scrollTrigger: {
                trigger: list,
                start: "25% 100%",
                end: "112.5% 100%",
                scrub: true
            }
        });
        rows.slice(1).forEach((row, index) => {
            const step = index + 1;
            timeline.fromTo(row, { yPercent: -100 * step, rotate: -5 * step }, { yPercent: 0, rotate: 0, ease: "power1.out", duration: 1 }, 0);
            timeline.fromTo(row, { "--shade": shades[index] }, { "--shade": 0, ease: "none", duration: .75 }, 0);
        });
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
