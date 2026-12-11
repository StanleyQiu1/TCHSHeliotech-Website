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
            HX.scrollTo(spot(index));
        });
        link.setAttribute("draggable", "false");
        image.setAttribute("draggable", "false");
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

    const spot = index => {
        const goal = Math.max(0, Math.min(count - 1, index));
        let lo = 0;
        let hi = 1;
        for (let n = 0; n < 24; n += 1) {
            const mid = (lo + hi) / 2;
            if (camera(mid * (count - 1)) < goal) lo = mid;
            else hi = mid;
        }
        return trigger.start + (trigger.end - trigger.start) * hi;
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

    const span = () => trigger ? trigger.end - trigger.start : 1;
    const perCard = () => span() / (count - 1);
    const unit = () => width * GAP;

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

    const current = () => Math.round(camera(last * (count - 1)));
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
