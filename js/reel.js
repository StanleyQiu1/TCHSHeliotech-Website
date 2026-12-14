(() => {
    "use strict";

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
        const wave = Math.sin(Math.PI * d);
        const curve = .42 * smooth(0, 1, Math.abs(d)) + (d > 0 ? 1 : .75) * wave * wave;
        return {
            x: out[0],
            y: out[1],
            z: out[2],
            ry: out[3],
            rz: out[4],
            bend: d < 0 ? -curve : curve
        };
    };

    const axisOf = (sx, sy, axis) => {
        if (sx + sy < 6) return axis;
        if (!axis) return sx > sy ? "x" : "y";
        if (axis === "y" && sx > sy * 2 && sx > 12) return "x";
        if (axis === "x" && sy > sx * 2 && sy > 12) return "y";
        return axis;
    };

    globalThis.HXReel = { pose, axisOf };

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
    let slices = 0;
    let span = 0;
    let lens = 927;
    let shown = -1;
    let filled = null;
    let pos = 0;
    let goal = 0;
    let dragging = false;
    let ticking = false;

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
        const item = { card, link, frame, image, strips: [], source: "", on: null, move: "", bend: null };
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
            for (let k = 0; k < total; k += 1) {
                const strip = document.createElement("span");
                strip.className = "hx-strip";
                strip.setAttribute("aria-hidden", "true");
                strip.style.setProperty("--k", String(k));
                item.frame.append(strip);
                item.strips.push(strip);
            }
            item.bend = null;
        });
    };

    const measure = () => {
        const vw = stick.clientWidth;
        span = vw;
        lens = Math.max(927, window.innerWidth * 1.03);
        const phone = vw < 760;
        const box = stick.getBoundingClientRect();
        const top = head.getBoundingClientRect().bottom - box.top;
        const bottom = foot.getBoundingClientRect().top - box.top;
        const room = bottom - top;
        const ratio = phone ? 1.2 : .5625;
        const pad = phone ? 28 : 44;
        const total = phone ? 10 : 14;
        if (total !== slices) build(total);
        const wide = phone ? vw * .8 : Math.min(vw * .68, stick.clientHeight * .56 / ratio, 1160);
        width = Math.max(160, Math.min(wide, (room - pad * 2) / ratio));
        height = width * ratio;
        const style = track.style;
        style.setProperty("--cw", `${width.toFixed(1)}px`);
        style.setProperty("--ch", `${height.toFixed(1)}px`);
        style.setProperty("--sw", `${(width / slices).toFixed(3)}px`);
        style.setProperty("--cy", `${(top + room / 2).toFixed(1)}px`);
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

    const render = cam => {
        pos = cam;
        for (let i = 0; i < count; i += 1) {
            const item = items[i];
            const d = i - cam;
            const p = pose(d);
            const near = lens / (lens - p.z * width);
            const on = d > -3 && d < 5 && (Math.abs(p.x) - .65) * width * near < span / 2;
            if (on !== item.on) {
                item.on = on;
                item.card.classList.toggle("is-off", !on);
            }
            if (!on && item.move) continue;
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
    const unit = () => width * 1.02;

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

    let axis = "";
    let sx = 0;
    let sy = 0;
    let lastWheel = -1e9;

    const wheel = event => {
        if (event.ctrlKey) return;
        const scale = event.deltaMode === 1 ? 16 : 1;
        const dx = event.deltaX * scale;
        const dy = event.deltaY * scale;
        if (event.timeStamp - lastWheel > 160) {
            axis = "";
            sx = 0;
            sy = 0;
        }
        lastWheel = event.timeStamp;
        sx = sx * .8 + Math.abs(dx);
        sy = sy * .8 + Math.abs(dy);
        axis = axisOf(sx, sy, axis);
        const sideways = dx !== 0 && Math.abs(dx) >= Math.abs(dy);
        if (axis !== "x" && !sideways) return;
        event.preventDefault();
        event.stopPropagation();
        if (axis !== "x") return;
        goal = clamp(goal + dx / unit() * 1.15, 0, count - 1);
        run();
    };

    let down = null;

    const press = event => {
        if (event.pointerType === "mouse" && event.button !== 0) return;
        down = { id: event.pointerId, x: event.clientX, y: event.clientY, from: pos, lx: event.clientX, lt: event.timeStamp, v: 0, moved: false };
    };

    const drag = event => {
        if (!down || event.pointerId !== down.id) return;
        if (event.pointerType === "mouse" && !down.moved && !(event.buttons & 1)) {
            down = null;
            return;
        }
        const dx = event.clientX - down.x;
        if (!down.moved) {
            const dy = event.clientY - down.y;
            if (Math.abs(dy) > Math.abs(dx) + 4) {
                down = null;
                return;
            }
            if (Math.abs(dx) < 7) return;
            down.moved = true;
            down.x = event.clientX;
            down.from = pos;
            dragging = true;
            track.setPointerCapture(event.pointerId);
            reel.classList.add("is-dragging");
            run();
        }
        const dt = event.timeStamp - down.lt;
        if (dt > 0) down.v = down.v * .6 + (event.clientX - down.lx) / dt * .4;
        down.lx = event.clientX;
        down.lt = event.timeStamp;
        const raw = down.from - (event.clientX - down.x) / unit();
        const over = raw < 0 ? raw * .35 : raw > count - 1 ? count - 1 + (raw - count + 1) * .35 : raw;
        pos = over;
        goal = over;
    };

    let suppress = false;

    const release = event => {
        if (!down || event.pointerId !== down.id) return;
        const was = down;
        down = null;
        if (!was.moved) return;
        dragging = false;
        reel.classList.remove("is-dragging");
        const idle = event.timeStamp - was.lt > 90;
        goal = clamp(pos - (idle ? 0 : was.v) * 1000 * .22 / unit(), 0, count - 1);
        run();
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
    reel.addEventListener("keydown", event => {
        if (event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return;
        if (event.key === "ArrowRight") {
            event.preventDefault();
            settle(Math.floor(goal + .001) + 1);
        } else if (event.key === "ArrowLeft") {
            event.preventDefault();
            settle(Math.ceil(goal - .001) - 1);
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
