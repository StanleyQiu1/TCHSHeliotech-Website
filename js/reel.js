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
    if (!reel || !HX || HX.reduced || !HX.gsap) return;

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
    let pos = 0;
    let goal = 0;
    let dragging = false;
    let ticking = false;
    let idle = 0;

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
            if (link.matches(":focus-visible")) settle(index);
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

    const render = cam => {
        pos = cam;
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
        const fill = Math.round(Math.max(.02, Math.min(1, cam / (count - 1))) * 1000) / 1000;
        if (fill !== filled && bar) {
            filled = fill;
            bar.style.transform = `scaleX(${fill})`;
        }
    };

    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    const unit = () => width * GAP;

    const tick = (time, delta) => {
        const dt = Math.min(.05, (delta || 16) / 1000);
        if (dragging) {
            render(pos);
            return;
        }
        const next = pos + (goal - pos) * (1 - Math.exp(-dt * 13));
        if (Math.abs(goal - next) < .0006) {
            render(goal);
            stop();
            return;
        }
        render(next);
    };

    const run = () => {
        if (ticking) return;
        ticking = true;
        HX.gsap.ticker.add(tick);
    };

    const stop = () => {
        if (!ticking) return;
        ticking = false;
        HX.gsap.ticker.remove(tick);
    };

    function settle(index) {
        goal = clamp(Math.round(index), 0, count - 1);
        run();
    }

    let travel = false; let origin = 0;

    const wheel = event => {
        const dx = event.deltaX;
        if (Math.abs(dx) <= Math.abs(event.deltaY) || event.ctrlKey) return;
        event.preventDefault();
        const scale = event.deltaMode === 1 ? 16 : 1;
        if (!travel) origin = goal; goal = clamp(goal + dx * scale / unit() * 1.15, Math.max(-.2, origin - 2.2), Math.min(count - .8, origin + 2.2)); travel = true;
        run();
        clearTimeout(idle);
        idle = setTimeout(() => { travel = false; settle(goal); }, 110);
    };

    let down = null;

    const press = event => {
        clearTimeout(idle);
        if (event.pointerType === "mouse" && event.button !== 0) return;
        down = { id: event.pointerId, x: event.clientX, y: event.clientY, from: pos, t: event.timeStamp, lx: event.clientX, lt: event.timeStamp, v: 0, moved: false };
    };

    const drag = event => {
        if (!down || event.pointerId !== down.id) return;
        const dx = event.clientX - down.x;
        if (!down.moved) {
            const dy = event.clientY - down.y; if (Math.abs(dy) > Math.abs(dx) + 4) { down = null; return; }
            if (Math.abs(dx) < 7) return;
            down.moved = true;
            dragging = true;
            track.setPointerCapture(event.pointerId);
            reel.classList.add("is-dragging");
            run();
        }
        const dt = event.timeStamp - down.lt;
        if (dt > 0) down.v = down.v * .6 + (event.clientX - down.lx) / dt * .4;
        down.lx = event.clientX;
        down.lt = event.timeStamp;
        const raw = down.from - dx / unit();
        const over = raw < 0 ? raw * .35 : raw > count - 1 ? count - 1 + (raw - count + 1) * .35 : raw;
        pos = over;
        goal = over;
    };

    const release = event => {
        if (!down || event.pointerId !== down.id) return;
        const was = down;
        down = null;
        if (!was.moved) return;
        dragging = false;
        reel.classList.remove("is-dragging");
        const throwTo = pos - was.v * 1000 * .22 / unit();
        settle(clamp(throwTo, was.from - 1.6, was.from + 1.6));
        suppress = true;
        setTimeout(() => { suppress = false; }, 60);
    };

    let suppress = false;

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
    reel.addEventListener("keydown", event => {
        if (event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return;
        if (event.key === "ArrowRight") {
            event.preventDefault();
            settle(goal + 1);
        } else if (event.key === "ArrowLeft") {
            event.preventDefault();
            settle(goal - 1);
        }
    });

    reel.classList.add("is-3d");
    measure();
    render(0);
    new ResizeObserver(() => {
        measure();
        render(pos);
    }).observe(stick);
    if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(() => {
            measure();
            render(pos);
        });
    }
})();
