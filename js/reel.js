(() => {
    "use strict";

    const TAU = Math.PI * 2;
    const DWELL = .75;
    const GAP = 1.07;
    const ARC = .12;
    const DEPTH = .28;

    const smooth = (a, b, v) => {
        const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
        return t * t * (3 - 2 * t);
    };

    const camera = q => q - DWELL * Math.sin(TAU * q) / TAU;

    const path = d => ({
        x: d * GAP,
        y: ARC * d * d,
        curl: smooth(0, 1, Math.abs(d)),
        side: d < 0 ? -1 : 1
    });

    globalThis.HXReel = { path, camera };

    if (typeof document === "undefined") return;

    const HX = window.HX;
    const reel = document.querySelector("#featured.hx-reel");
    if (!reel || !HX || HX.reduced || !HX.ScrollTrigger) return;

    const ScrollTrigger = HX.ScrollTrigger;
    const stick = reel.querySelector(".hx-reel-stick");
    const head = reel.querySelector(".hx-reel-head");
    const foot = reel.querySelector(".hx-reel-foot");
    const track = reel.querySelector(".hx-reel-track");
    const now = reel.querySelector(".hx-reel-now");
    const bar = reel.querySelector(".hx-reel-bar span");
    const count = track.children.length;
    if (count < 2) return;

    let width = 0;
    let height = 0;
    let lens = 1000;
    let reach = 2;
    let slices = 0;
    let shown = -1;
    let filled = null;
    let last = 0;
    let trigger = null;

    const cover = item => {
        const nw = item.image.naturalWidth;
        const nh = item.image.naturalHeight;
        if (!nw || !width) return;
        const scale = Math.max(width / nw, height / nh);
        const style = item.frame.style;
        style.setProperty("--bw", `${(nw * scale).toFixed(1)}px`);
        style.setProperty("--bh", `${(nh * scale).toFixed(1)}px`);
        style.setProperty("--bx", `${((width - nw * scale) / 2).toFixed(1)}px`);
        style.setProperty("--by", `${((height - nh * scale) / 2).toFixed(1)}px`);
    };

    const items = [...track.children].map((card, index) => {
        const link = card.querySelector("a");
        const frame = card.querySelector(".hx-reel-frame");
        const image = frame.querySelector("img");
        const item = { card, link, frame, image, strips: [], shapes: [], source: "", on: null, move: "" };
        image.loading = "eager";
        const paint = () => {
            if (!image.naturalWidth) return;
            const source = image.currentSrc || image.src;
            if (item.source === source) return;
            item.source = source;
            const apply = () => {
                frame.style.setProperty("--img", `url("${source}")`);
                cover(item);
            };
            if (typeof image.decode === "function") image.decode().then(apply, apply);
            else apply();
        };
        if (image.complete) paint();
        image.addEventListener("load", paint);
        link.addEventListener("focus", () => {
            if (!trigger || !link.matches(":focus-visible")) return;
            const goal = trigger.start + (trigger.end - trigger.start) * index / (count - 1);
            if (Math.abs(window.scrollY - goal) > 2) HX.scrollTo(goal);
        });
        return item;
    });

    const build = total => {
        slices = total;
        items.forEach(item => {
            item.strips.forEach(strip => strip.remove());
            item.strips = [];
            item.shapes = [];
            for (let k = 0; k < total; k += 1) {
                const strip = document.createElement("span");
                strip.className = "hx-strip";
                strip.setAttribute("aria-hidden", "true");
                strip.style.setProperty("--k", String(k));
                item.frame.append(strip);
                item.strips.push(strip);
                item.shapes.push("");
            }
        });
    };

    const measure = () => {
        const vw = stick.clientWidth;
        const phone = vw < 760;
        const box = stick.getBoundingClientRect();
        const top = head.getBoundingClientRect().bottom - box.top;
        const bottom = foot.getBoundingClientRect().top - box.top;
        const room = bottom - top;
        const ratio = phone ? 1.2 : .5625;
        const pad = phone ? 28 : 44;
        const total = phone ? 10 : 14;
        if (total !== slices) build(total);
        const wide = phone ? vw * .78 : Math.min(vw * .64, 1120);
        width = Math.max(160, Math.min(wide, (room - pad * 2) / (ratio * (1 + ARC * 2))));
        height = width * ratio;
        lens = parseFloat(getComputedStyle(track).perspective) || 1000;
        reach = (vw / 2 + width / 2) / (width * GAP) + .02;
        const style = track.style;
        style.setProperty("--cw", `${width.toFixed(1)}px`);
        style.setProperty("--ch", `${height.toFixed(1)}px`);
        style.setProperty("--sw", `${(width / slices).toFixed(3)}px`);
        style.setProperty("--cy", `${(top + room / 2 - ARC * height * .5).toFixed(1)}px`);
        items.forEach(item => {
            cover(item);
            item.move = "";
            item.shapes.fill("");
        });
    };

    const ex = [];
    const ez = [];

    const shape = (item, x, curl, side) => {
        const step = width / slices;
        const depth = DEPTH * lens * curl;
        for (let j = 0; j <= slices; j += 1) {
            const u = j / slices * 2 - 1;
            const w = (1 + side * u) / 2;
            const z = -depth * w * w;
            ez[j] = z;
            ex[j] = (x + u * width / 2) * (lens - z) / lens - x;
        }
        for (let k = 0; k < slices; k += 1) {
            const dx = ex[k + 1] - ex[k];
            const dz = ez[k + 1] - ez[k];
            const cx = (ex[k + 1] + ex[k]) / 2;
            const cz = (ez[k + 1] + ez[k]) / 2;
            const flat = depth === 0;
            const value = flat
                ? `translate3d(${cx.toFixed(2)}px,0,0)`
                : `translate3d(${cx.toFixed(2)}px,0,${cz.toFixed(2)}px) rotateY(${(Math.atan2(-dz, dx) * 57.29578).toFixed(3)}deg) scaleX(${(Math.hypot(dx, dz) / step).toFixed(4)})`;
            if (value !== item.shapes[k]) {
                item.shapes[k] = value;
                item.strips[k].style.transform = value;
            }
        }
    };

    const render = progress => {
        last = progress;
        const cam = camera(progress * (count - 1));
        for (let i = 0; i < count; i += 1) {
            const item = items[i];
            const d = i - cam;
            const on = Math.abs(d) < reach;
            if (on !== item.on) {
                item.on = on;
                item.card.classList.toggle("is-off", !on);
            }
            const p = path(on ? d : Math.sign(d) * reach);
            const x = p.x * width;
            const y = p.y * height;
            const move = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0)`;
            if (move !== item.move) {
                item.move = move;
                item.card.style.transform = move;
            }
            if (on) shape(item, x, Math.round(p.curl * 4000) / 4000, p.side);
        }
        const index = Math.max(0, Math.min(count - 1, Math.round(cam)));
        if (index !== shown) {
            shown = index;
            if (now) now.textContent = String(index + 1).padStart(2, "0");
        }
        const fill = Math.round(Math.max(.02, progress) * 1000) / 1000;
        if (fill !== filled && bar) {
            filled = fill;
            bar.style.transform = `scaleX(${fill})`;
        }
    };

    reel.classList.add("is-3d");
    measure();
    trigger = ScrollTrigger.create({
        trigger: reel,
        start: "top top",
        end: "bottom bottom",
        onUpdate: self => render(self.progress),
        onRefresh: self => render(self.progress)
    });
    ScrollTrigger.addEventListener("refreshInit", measure);
    render(trigger.progress);
    if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(() => {
            measure();
            render(last);
        });
    }
})();
