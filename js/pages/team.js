(() => {
    const list = document.querySelector(".tm-fold");
    if (!list) return;
    const rows = [...list.querySelectorAll(".tm-fold-row")].map(row => ({
        row,
        head: row.querySelector(".tm-fold-head"),
        desc: row.querySelector(".tm-fold-desc"),
        leaf: row.querySelector(".tm-fold-leaf"),
        top: 0,
        h: 0,
        f: 0,
        p: -1,
        lift: -1
    }));
    const net = window.HXNet || null;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const clamp = value => Math.min(1, Math.max(0, value));
    let vh = window.innerHeight;
    let trigger = null;

    const clear = () => {
        rows.forEach(item => {
            item.p = -1;
            item.lift = -1;
            item.row.style.transform = "";
            item.row.style.clipPath = "";
            item.desc.style.opacity = "";
            item.desc.style.transform = "";
            item.leaf.style.transform = "";
            item.leaf.style.removeProperty("--shade");
        });
    };

    const stop = () => {
        if (trigger) trigger.kill();
        trigger = null;
        clear();
    };

    const measure = () => {
        vh = window.innerHeight;
        rows.forEach(item => {
            const pad = parseFloat(getComputedStyle(item.row).paddingTop) || 0;
            item.top = item.row.offsetTop;
            item.h = item.row.offsetHeight;
            item.f = Math.min(item.h, item.head.offsetTop + item.head.offsetHeight + pad);
            item.p = -1;
            item.lift = -1;
        });
    };

    const render = () => {
        vh = window.innerHeight;
        const base = list.getBoundingClientRect().top;
        let lift = 0;
        rows.forEach(item => {
            const span = item.h - item.f;
            const range = Math.max(48, Math.min(vh * .42, span - vh * .09));
            const top = base + item.top - lift;
            const p = Math.round(clamp((vh * .94 - top - item.f) / range) * 1000) / 1000;
            const cut = Math.round(span * (1 - p) * 10) / 10;
            const shift = Math.round(lift * 10) / 10;
            if (shift !== item.lift) {
                item.lift = shift;
                item.row.style.transform = shift ? `translate3d(0, ${-shift}px, 0)` : "";
            }
            if (p !== item.p) {
                item.p = p;
                const eased = p * (2 - p);
                item.row.style.clipPath = p < 1 ? `inset(0 0 ${cut.toFixed(1)}px 0)` : "";
                item.desc.style.opacity = String(clamp((p - .3) / .55));
                item.desc.style.transform = p < 1 ? `translate3d(0, ${((1 - eased) * 16).toFixed(1)}px, 0)` : "";
                item.leaf.style.transform = p < 1 ? `rotateX(${((1 - eased) * -88).toFixed(2)}deg)` : "";
                item.leaf.style.setProperty("--shade", (1 - eased).toFixed(3));
            }
            lift += cut;
        });
    };

    const start = () => {
        const HX = window.HX;
        const ScrollTrigger = HX && HX.ScrollTrigger;
        if (reduced || !ScrollTrigger || (net && net.lite)) return;
        measure();
        trigger = ScrollTrigger.create({
            trigger: list,
            start: "top bottom",
            end: "bottom top",
            onUpdate: render,
            onToggle: render,
            onRefreshInit: clear,
            onRefresh: () => {
                measure();
                render();
            }
        });
        render();
        if (net) net.onChange(state => {
            if (state.lite) stop();
        });
    };

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
    else start();
})();
