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
        rows.p = -1;
        rows.forEach(item => {
            item.p = -1;
            item.lift = -1;
            item.row.style.transform = "";
            item.desc.style.opacity = "";
            item.row.style.removeProperty("--shade");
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
        const range = Math.max(200, vh * .8);
        const p = Math.round(clamp((vh * 1.0 - base - rows[1].top) / range) * 1000) / 1000;
        if (p === rows.p) return;
        rows.p = p;
        const open = 1 - Math.pow(p, 1.1);
        const angle = open * -62;
        const squash = 1 - Math.cos(angle * Math.PI / 180);
        let lift = 0;
        rows.forEach((item, index) => {
            if (index === 0 || p >= 1) {
                item.row.style.transform = "";
                item.row.style.setProperty("--shade", "0");
                item.desc.style.opacity = "";
                return;
            }
            const shift = Math.round(lift * 10) / 10;
            item.row.style.transform = `translate3d(0, ${-shift}px, 0) perspective(1100px) rotateX(${angle.toFixed(2)}deg) skewY(${(open * -6).toFixed(2)}deg)`;
            item.row.style.setProperty("--shade", (open * .55).toFixed(3));
            item.desc.style.opacity = String(.65 + .35 * (1 - open));
            lift += item.h * squash;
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
