(() => {
    "use strict";

    const TAU = Math.PI * 2;
    const DWELL = .6;
    const SLOTS = [
        [-3, -1.9, .36, 1.05, 90, -70],
        [-2, -2.0, .3, .91, 69, -50],
        [-1, -1.27, .22, .64, 41, -18],
        [0, 0, 0, 0, 0, 0],
        [1, 1.02, -.2, -.72, -27, 13],
        [2, 2.2, -.34, -1, -32, 14],
        [3, 2.95, -.46, -1.25, -35, 15],
        [4, 3.9, -.58, -1.5, -38, 16],
        [5, 4.85, -.7, -1.75, -41, 17]
    ];

    const smooth = (a, b, v) => {
        const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
        return t * t * (3 - 2 * t);
    };

    const camera = q => q - DWELL * Math.sin(TAU * q) / TAU;

    const pose = d => {
        const t = Math.max(-3, Math.min(5, d));
        const i = Math.min(SLOTS.length - 2, Math.floor(t + 3));
        const p0 = SLOTS[Math.max(0, i - 1)];
        const p1 = SLOTS[i];
        const p2 = SLOTS[i + 1];
        const p3 = SLOTS[Math.min(SLOTS.length - 1, i + 2)];
        const u = t - p1[0];
        const out = [];
        for (let k = 1; k < 6; k += 1) {
            const a0 = p0[k];
            const a1 = p1[k];
            const a2 = p2[k];
            const a3 = p3[k];
            out.push(.5 * ((2 * a1) + (-a0 + a2) * u + (2 * a0 - 5 * a1 + 4 * a2 - a3) * u * u + (-a0 + 3 * a1 - 3 * a2 + a3) * u * u * u));
        }
        const m = Math.abs(d);
        const wave = Math.sin(Math.PI * d);
        const curve = .42 * smooth(0, 1, m) + (d > 0 ? 1 : .75) * wave * wave;
        return {
            x: out[0],
            y: out[1],
            z: out[2],
            ry: out[3],
            rz: out[4],
            bend: d < 0 ? -curve : curve,
            alpha: smooth(-1, -.5, d) * (1 - smooth(1.6, 2, d)),
            title: 1 - smooth(.07, .24, m),
            meta: 1 - smooth(.045, .19, m),
            arrow: 1 - smooth(.02, .14, m)
        };
    };

    globalThis.HXReel = { pose, camera };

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
        const item = {
            card,
            link,
            frame,
            image,
            text: card.querySelector(".hx-reel-text"),
            parts: [card.querySelector(".hx-reel-title"), card.querySelector(".hx-reel-meta"), card.querySelector(".hx-reel-arrow")],
            strips: [],
            source: "",
            on: null,
            move: "",
            bend: null,
            alpha: null,
            fade: [null, null, null],
            shift: [null, null, null]
        };
        card.style.zIndex = String(count - index);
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
            for (let k = 0; k < total; k += 1) {
                const strip = document.createElement("span");
                strip.className = "hx-strip";
                strip.setAttribute("aria-hidden", "true");
                strip.style.setProperty("--k", String(k));
                item.frame.append(strip);
                item.strips.push(strip);
            }
            item.bend = null;
            item.alpha = null;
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
        const gap = phone ? 14 : 18;
        const pad = phone ? 16 : 24;
        const total = phone ? 10 : 14;
        if (total !== slices) build(total);
        const wide = phone ? vw * .8 : Math.min(vw * .68, stick.clientHeight * .56 / ratio, 1160);
        let caption = 0;
        let next = wide;
        for (let pass = 0; pass < 2; pass += 1) {
            track.style.setProperty("--cw", `${next.toFixed(1)}px`);
            caption = 0;
            items.forEach(item => {
                caption = Math.max(caption, item.text.offsetHeight);
            });
            next = Math.max(160, Math.min(wide, (room - caption - gap - pad * 2) / ratio));
        }
        width = next;
        height = width * ratio;
        const block = height + gap + caption;
        const style = track.style;
        style.setProperty("--cw", `${width.toFixed(1)}px`);
        style.setProperty("--ch", `${height.toFixed(1)}px`);
        style.setProperty("--sw", `${(width / slices).toFixed(3)}px`);
        style.setProperty("--gap", `${gap}px`);
        style.setProperty("--cap", `${caption}px`);
        style.setProperty("--cy", `${(top + (room - block) / 2 + height / 2).toFixed(1)}px`);
        items.forEach(item => {
            cover(item);
            item.move = "";
            item.bend = null;
        });
    };

    const curl = (item, bend) => {
        const flat = Math.abs(bend) < .001;
        const radius = flat ? 0 : width / bend;
        const step = width / slices;
        const mid = (slices - 1) / 2;
        for (let k = 0; k < slices; k += 1) {
            const offset = k - mid;
            if (flat) {
                item.strips[k].style.transform = `translate3d(${(offset * step).toFixed(2)}px,0,0)`;
            } else {
                const angle = offset * bend / slices;
                item.strips[k].style.transform = `translate3d(${(radius * Math.sin(angle)).toFixed(2)}px,0,${(-radius * (1 - Math.cos(angle))).toFixed(2)}px) rotateY(${(angle * 57.29578).toFixed(3)}deg)`;
            }
        }
    };

    const render = progress => {
        last = progress;
        const cam = camera(progress * (count - 1));
        for (let i = 0; i < count; i += 1) {
            const item = items[i];
            const d = Math.max(-1, Math.min(2, i - cam));
            const on = d > -1 && d < 2;
            if (on !== item.on) {
                item.on = on;
                item.card.classList.toggle("is-off", !on);
            } else if (!on && item.move) continue;
            const p = pose(d);
            const move = `translate3d(${(p.x * width).toFixed(1)}px,${(p.y * width).toFixed(1)}px,${(p.z * width).toFixed(1)}px) rotateY(${p.ry.toFixed(2)}deg) rotateZ(${p.rz.toFixed(2)}deg)`;
            if (move !== item.move) {
                item.move = move;
                item.card.style.transform = move;
            }
            const bend = Math.round(p.bend * 2000) / 2000;
            if (bend !== item.bend) {
                item.bend = bend;
                curl(item, bend);
            }
            const alpha = Math.round(p.alpha * 200) / 200;
            if (alpha !== item.alpha) {
                item.alpha = alpha;
                const value = alpha === 1 ? "" : String(alpha);
                for (let k = 0; k < slices; k += 1) item.strips[k].style.opacity = value;
            }
            const drift = d * width;
            const fades = [p.title, p.meta, p.arrow];
            const rates = [.08, .14, .22];
            for (let k = 0; k < 3; k += 1) {
                const fade = Math.round(fades[k] * alpha * 200) / 200;
                if (fade !== item.fade[k]) {
                    item.fade[k] = fade;
                    item.parts[k].style.opacity = String(fade);
                }
                const shift = fade === 0 ? 0 : Math.round(drift * rates[k] * 4) / 4;
                if (shift !== item.shift[k]) {
                    item.shift[k] = shift;
                    item.parts[k].style.transform = k === 2
                        ? `translate3d(${shift}px,${(-shift * .35).toFixed(2)}px,0)`
                        : `translate3d(${shift}px,0,0)`;
                }
            }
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
