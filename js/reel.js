(() => {
    "use strict";

    const slots = [
        [-3, -1.9, .36, 1.05, 90, -70, 0],
        [-2, -2.0, .3, .91, 69, -50, 0],
        [-1, -1.27, .22, .64, 41, -18, .04],
        [0, 0, 0, 0, 0, 0, 1],
        [1, .95, -.2, -.72, -27, 13, 1],
        [2, .86, -.26, -1.43, -31, 7, .98],
        [3, -.16, -.06, -2.15, -31, -5, 0],
        [4, -.98, .13, -2.86, -31, -11, 0],
        [5, -1.2, .2, -3.58, -31, -11, 0]
    ];

    const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));

    const sample = d => {
        const t = clamp(d, -3, 5);
        const i = Math.min(slots.length - 2, Math.floor(t + 3));
        const p0 = slots[Math.max(0, i - 1)];
        const p1 = slots[i];
        const p2 = slots[i + 1];
        const p3 = slots[Math.min(slots.length - 1, i + 2)];
        const u = t - p1[0];
        const out = [];
        for (let k = 1; k < 7; k += 1) {
            out.push(.5 * ((2 * p1[k]) + (-p0[k] + p2[k]) * u + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * u * u + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * u * u * u));
        }
        return out;
    };

    globalThis.HXReel = { sample };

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

    const slices = 24;
    let width = 0;
    let height = 0;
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
            HX.scrollTo(spot(index));
        });
        link.setAttribute("draggable", "false");
        image.setAttribute("draggable", "false");
        return item;
    });

    const build = () => {
        items.forEach(item => {
            item.strips.forEach(strip => strip.remove());
            item.strips = [];
            item.shapes = [];
            for (let k = 0; k < slices; k += 1) {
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
        const vh = stick.clientHeight;
        const phone = vw < 760;
        const box = stick.getBoundingClientRect();
        const top = head.getBoundingClientRect().bottom - box.top;
        const bottom = foot.getBoundingClientRect().top - box.top;
        const room = bottom - top;
        const wide = phone ? vw * .86 : Math.min(vw * .72, vh * .54 / .5625, 1200);
        width = Math.max(160, Math.min(wide, room * .82 / .5625));
        height = width * .5625;
        track.style.perspective = `${Math.round(Math.max(vw, 900) * 1.03)}px`;
        const style = track.style;
        style.setProperty("--cw", `${width.toFixed(1)}px`);
        style.setProperty("--ch", `${height.toFixed(1)}px`);
        style.setProperty("--sw", `${(width / slices).toFixed(3)}px`);
        style.setProperty("--cy", `${(top + room / 2).toFixed(1)}px`);
        items.forEach(item => {
            cover(item);
            item.move = "";
            item.shapes.fill("");
        });
    };

    const spot = index => trigger.start + (trigger.end - trigger.start) * clamp(index, 0, count - 1) / (count - 1);

    const render = progress => {
        last = progress;
        const cam = progress * (count - 1);
        for (let i = 0; i < count; i += 1) {
            const item = items[i];
            const d = i - cam;
            const shaped = d > 0 && d < 1 ? Math.pow(d, 1.6) : d < 0 && d > -1 ? -Math.pow(-d, 1.15) : d;
            const pose = sample(shaped);
            const x = pose[0];
            const y = pose[1];
            const z = pose[2];
            let ry = pose[3];
            let rz = pose[4];
            if (d < 0 && d > -1) {
                ry = 41 * d * d;
                rz = 10 * d;
            }
            const travel = Math.abs(d - Math.round(d));
            let opacity;
            if (d < 0) opacity = d > -.85 ? clamp((d + 1.05) / .3) : clamp((d + 1) / .15) * .2;
            else if (d <= 1) opacity = 1;
            else if (d < 2) opacity = clamp((1.12 - d) / .12) + clamp((d - 1.9) / .1);
            else opacity = clamp(1 - (d - 2) * 1.5);
            const on = opacity >= .01;
            if (on !== item.on) {
                item.on = on;
                item.card.classList.toggle("is-off", !on);
            }
            if (!on) continue;
            item.frame.style.setProperty("--o", opacity.toFixed(3));
            item.card.style.zIndex = String(Math.round(500 - d * 100));
            const move = `translate3d(${(x * width).toFixed(1)}px, ${(y * width).toFixed(1)}px, ${(z * width).toFixed(1)}px) rotateY(${ry.toFixed(2)}deg) rotateZ(${rz.toFixed(2)}deg)`;
            if (move !== item.move) {
                item.move = move;
                item.card.style.transform = move;
            }
            const arc = Math.min(Math.abs(Math.round(d)), 1) * .42 + Math.sin(travel * Math.PI) * 1.05;
            const bend = d < 0 && d > -.5 ? arc * .6 : arc;
            const radius = bend > .001 ? width / bend : 0;
            const slice = bend / slices;
            for (let k = 0; k < slices; k += 1) {
                const offset = k - (slices - 1) / 2;
                const value = radius
                    ? `translateZ(${(-radius).toFixed(1)}px) rotateY(${(offset * slice * 57.2958).toFixed(3)}deg) translateZ(${radius.toFixed(1)}px)`
                    : `translateX(${(offset * width / slices).toFixed(2)}px)`;
                if (value !== item.shapes[k]) {
                    item.shapes[k] = value;
                    item.strips[k].style.transform = value;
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

    const span = () => trigger ? trigger.end - trigger.start : 1;
    const perCard = () => span() / (count - 1);
    const unit = () => width;

    let axis = "";
    let lastWheel = 0;

    const wheel = event => {
        if (event.ctrlKey) return;
        if (event.timeStamp - lastWheel > 140) {
            axis = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? "x" : "y";
        }
        lastWheel = event.timeStamp;
        if (axis !== "x") return;
        event.preventDefault();
        event.stopPropagation();
        const scale = event.deltaMode === 1 ? 16 : 1;
        HX.scrollTo(window.scrollY + event.deltaX * scale * perCard() / unit() * 1.15, { immediate: true, force: true });
    };

    let down = null;
    let suppress = false;

    const press = event => {
        if (event.pointerType === "mouse" && event.button !== 0) return;
        down = { id: event.pointerId, x: event.clientX, y: event.clientY, from: window.scrollY, moved: false };
    };

    const drag = event => {
        if (!down || event.pointerId !== down.id) return;
        const dx = event.clientX - down.x;
        if (!down.moved) {
            const dy = event.clientY - down.y;
            if (Math.abs(dy) > Math.abs(dx) + 4) { down = null; return; }
            if (Math.abs(dx) < 7) return;
            down.moved = true;
            track.setPointerCapture(event.pointerId);
            reel.classList.add("is-dragging");
        }
        HX.scrollTo(down.from - dx * perCard() / unit(), { immediate: true, force: true });
    };

    const release = event => {
        if (!down || event.pointerId !== down.id) return;
        const was = down;
        down = null;
        if (!was.moved) return;
        reel.classList.remove("is-dragging");
        suppress = true;
        setTimeout(() => { suppress = false; }, 60);
    };

    track.addEventListener("pointerdown", press);
    track.addEventListener("pointermove", drag);
    track.addEventListener("pointerup", release);
    track.addEventListener("pointercancel", release);
    track.addEventListener("click", event => {
        if (suppress) {
            event.preventDefault();
            event.stopPropagation();
        }
    }, true);
    reel.addEventListener("wheel", wheel, { passive: false });

    const current = () => Math.round(last * (count - 1));
    reel.addEventListener("keydown", event => {
        if (event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return;
        if (event.key === "ArrowRight") {
            event.preventDefault();
            HX.scrollTo(spot(current() + 1));
        } else if (event.key === "ArrowLeft") {
            event.preventDefault();
            HX.scrollTo(spot(current() - 1));
        }
    });

    reel.classList.add("is-3d");
    build();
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
