(() => {
    "use strict";

    const W = 774.5;
    const H = 435.8;
    const P = 1100;
    const NEAR = -.75;
    const FAR = 2.5;
    const KEYS = ["X", "Y", "Z", "rx", "ry", "rz"];

    const curve = d => {
        const X = 1234.5 * d - 208.8 * d * d - 40.3 * d * d * d;
        const x = X / 1000;
        return {
            X,
            Y: 27.75 * x ** 3 - 4.76 * x * x - 154.57 * x,
            Z: -269.36 * x ** 3 - 80.76 * x * x - 217.55 * x,
            rx: .186 * x ** 3 - 4.339 * x * x - .256 * x,
            ry: -26.415 * x,
            rz: 9.544 * x
        };
    };

    const slope = d => {
        const a = curve(d - .001);
        const b = curve(d + .001);
        const out = {};
        KEYS.forEach(key => { out[key] = (b[key] - a[key]) / .002; });
        return out;
    };

    const farSlope = slope(1);
    const nearSlope = slope(NEAR);

    const pose = d => {
        const at = Math.max(NEAR, Math.min(1, d));
        const out = curve(at);
        if (d > 1) KEYS.forEach(key => { out[key] += farSlope[key] * (d - 1); });
        if (d < NEAR) out.X += nearSlope.X * (d - NEAR);
        const wave = Math.sin(Math.PI * Math.max(NEAR, Math.min(2, d)));
        out.k = -95 * wave;
        out.c = 11.8 * wave;
        return out;
    };

    const RAD = Math.PI / 180;

    const project = (u, v, d) => {
        const p = pose(d);
        let x = u * W / 2;
        let y = v * H / 2 + p.c * u * u;
        let z = p.k * u * u;
        let a = p.rx * RAD;
        [y, z] = [y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)];
        a = p.ry * RAD;
        [x, z] = [x * Math.cos(a) + z * Math.sin(a), -x * Math.sin(a) + z * Math.cos(a)];
        a = p.rz * RAD;
        [x, y] = [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
        const f = P / Math.max(1, P - z - p.Z);
        return [(x + p.X) * f, (y + p.Y) * f];
    };

    const view = { p: 0, s: 1, width: 0, height: 0 };

    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

    const band = (v, lo, hi) => {
        const reach = .35;
        if (v < lo) return lo - reach * (lo - v) / (lo - v + reach);
        if (v > hi) return hi + reach * (v - hi) / (v - hi + reach);
        return v;
    };

    const unband = (v, lo, hi) => {
        const reach = .35;
        const back = over => over * reach / (reach - Math.min(over, reach * .97));
        if (v < lo) return lo - back(lo - v);
        if (v > hi) return hi + back(v - hi);
        return v;
    };

    const GLIDE = .11;

    const chase = (p, goal, dt) => p + (goal - p) * (1 - Math.exp(-dt / GLIDE));

    const axisOf = (sx, sy, axis) => {
        if (sx + sy < 6) return axis;
        if (!axis) return sx > sy ? "x" : "y";
        if (axis === "y" && sx > sy * 2 && sx > 12) return "x";
        if (axis === "x" && sy > sx * 2 && sy > 12) return "y";
        return axis;
    };

    globalThis.HXReel = { pose, project, view, band, unband, chase, axisOf };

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

    const canvas = document.createElement("canvas");
    canvas.className = "hx-reel-gl";
    canvas.setAttribute("aria-hidden", "true");
    const gl = canvas.getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: true });
    if (!gl) return;

    const VERTEX = `#version 300 es
        in vec2 uv;
        uniform vec2 size;
        uniform vec3 rot;
        uniform vec3 move;
        uniform vec2 bend;
        uniform vec2 shift;
        uniform vec2 scale;
        out vec2 tc;
        vec2 turn(vec2 v, float a) {
            return vec2(v.x * cos(a) - v.y * sin(a), v.x * sin(a) + v.y * cos(a));
        }
        void main() {
            vec3 q = vec3(uv.x * size.x * .5, uv.y * size.y * .5 + bend.y * uv.x * uv.x, bend.x * uv.x * uv.x);
            q.xy += shift;
            q.yz = turn(q.yz, rot.x);
            q.xz = turn(q.xz, -rot.y);
            q.xy = turn(q.xy, rot.z);
            q += move;
            tc = uv * .5 + .5;
            gl_Position = vec4(q.x * scale.x, -q.y * scale.y, 0., (${P}. - q.z) / ${P}.);
        }`;

    const FRAGMENT = `#version 300 es
        precision highp float;
        in vec2 tc;
        uniform sampler2D map;
        uniform vec4 ink;
        out vec4 color;
        void main() {
            vec4 texel = texture(map, tc);
            color = ink.a < 0. ? vec4(texel.rgb, 1.) : vec4(ink.rgb, 1.) * ink.a * texel.a;
        }`;

    const SEGMENTS = 64;
    let uniforms = null;
    let blank = null;
    let lost = false;

    const setup = () => {
        const program = gl.createProgram();
        [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]].forEach(([type, source]) => {
            const shader = gl.createShader(type);
            gl.shaderSource(shader, source);
            gl.compileShader(shader);
            gl.attachShader(program, shader);
        });
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return false;
        gl.useProgram(program);
        const mesh = new Float32Array((SEGMENTS + 1) * 4);
        for (let i = 0; i <= SEGMENTS; i += 1) {
            const u = i / SEGMENTS * 2 - 1;
            mesh.set([u, -1, u, 1], i * 4);
        }
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, mesh, gl.STATIC_DRAW);
        const at = gl.getAttribLocation(program, "uv");
        gl.enableVertexAttribArray(at);
        gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
        uniforms = {};
        ["size", "rot", "move", "bend", "shift", "scale", "ink"].forEach(name => {
            uniforms[name] = gl.getUniformLocation(program, name);
        });
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        blank = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, blank);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([14, 29, 72, 255]));
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        return true;
    };

    if (!setup()) return;

    const items = [...track.children].map((card, index) => {
        const link = card.querySelector("a");
        const image = card.querySelector("img");
        const label = card.querySelector(".hx-reel-label");
        return { index, card, link, image, label, fade: -1, texture: null, source: "", size: 0, on: null, ready: false, mark: null, art: null, wide: 0, box: null, hot: false };
    });

    let ratio = 1;
    let shown = -1;
    let queued = false;

    const fill = (texture, source) => {
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        const sharp = gl.getExtension("EXT_texture_filter_anisotropic");
        if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    };

    const paint = (image, crop, wide, tall) => {
        const sheet = document.createElement("canvas");
        sheet.width = wide;
        sheet.height = tall;
        const pen = sheet.getContext("2d");
        pen.imageSmoothingQuality = "high";
        pen.drawImage(image, ...(crop || []), 0, 0, wide, tall);
        return sheet;
    };

    const frame = () => new Promise(done => requestAnimationFrame(done));
    let line = Promise.resolve();

    const upload = item => {
        const { image } = item;
        const source = image.currentSrc || image.src;
        const pick = (image.srcset || "").split(",").map(part => part.trim().split(/\s+/)).find(([url]) => url && new URL(url, location.href).href === source);
        const k = pick && /^\d+w$/.test(pick[1] || "") && image.naturalWidth ? parseInt(pick[1], 10) / image.naturalWidth : 1;
        const nw = image.naturalWidth * k;
        const nh = image.naturalHeight * k;
        if (!item.ready || lost || !nw || !view.width) return;
        const cropW = Math.min(nw, nh * W / H);
        const cropH = cropW * H / W;
        const limit = Math.min(2560, gl.getParameter(gl.MAX_TEXTURE_SIZE));
        const size = Math.max(2, Math.round(Math.min(limit, cropW, W * view.s * ratio * 1.25)));
        if (item.source === source && Math.abs(size - item.size) < item.size * .12) return;
        item.source = source;
        item.size = size;
        const tall = Math.max(2, Math.round(size * H / W));
        const crop = [(nw - cropW) / 2, (nh - cropH) / 2, cropW, cropH];
        line = line.then(async () => {
            if (item.source !== source || item.size !== size) return;
            let sheet = null;
            try {
                const file = await fetch(source);
                if (!file.ok) throw new Error(source);
                sheet = await createImageBitmap(await file.blob(), ...crop.map(Math.round), { resizeWidth: size, resizeHeight: tall, resizeQuality: "high" });
            } catch {
                sheet = paint(image, crop, size, tall);
            }
            await frame();
            if (lost) return;
            if (!item.texture) item.texture = gl.createTexture();
            fill(item.texture, sheet);
            if (sheet.close) sheet.close();
            redraw();
        }).catch(() => {});
    };

    const letter = item => {
        const { label } = item;
        if (!label || !view.width) return;
        const wide = label.offsetWidth;
        const tall = label.offsetHeight;
        if (!wide || !tall) return;
        item.box = [wide / view.s, tall / view.s, (label.offsetTop + tall / 2) / view.s - H / 2];
        const size = Math.round(wide * ratio * 1.25);
        if (!item.art || lost || (item.mark && Math.abs(size - item.wide) < item.wide * .12)) return;
        const sheet = paint(item.art, null, size, Math.max(2, Math.round(size * tall / wide)));
        if (!item.mark) item.mark = gl.createTexture();
        fill(item.mark, sheet);
        item.wide = size;
    };

    const visible = d => {
        if (d > FAR) return false;
        const halfW = view.width / 2 / view.s;
        const halfH = view.height / 2 / view.s;
        let left = 1e9;
        let right = -1e9;
        let top = 1e9;
        let bottom = -1e9;
        for (let i = -2; i <= 2; i += 1) {
            for (let v = -1; v <= 1; v += 2) {
                const [x, y] = project(i / 2, v, d);
                left = Math.min(left, x);
                right = Math.max(right, x);
                top = Math.min(top, y);
                bottom = Math.max(bottom, y);
            }
        }
        return right > -halfW && left < halfW && bottom > -halfH && top < halfH;
    };

    const place = (item, d) => {
        const s = view.s;
        const on = d > NEAR && d < 1.45 && visible(d);
        const p = pose(on ? d : 0);
        item.link.style.transform = `perspective(${(P * s).toFixed(1)}px) translate3d(${(p.X * s).toFixed(2)}px,${(p.Y * s).toFixed(2)}px,${(p.Z * s).toFixed(2)}px) rotateZ(${p.rz.toFixed(3)}deg) rotateY(${p.ry.toFixed(3)}deg) rotateX(${p.rx.toFixed(3)}deg)`;
        item.card.style.zIndex = String(1000 - Math.round(d * 10));
        if (item.label) {
            const fade = Math.round(clamp(Math.min((.8 - d) / .45, (d + .3) / .25), 0, 1) * 100) / 100;
            if (fade !== item.fade) {
                item.fade = fade;
            }
            const seen = item.mark && !lost ? "0" : String(fade);
            if (item.label.style.opacity !== seen) item.label.style.opacity = seen;
        }
        if (on !== item.on) {
            item.on = on;
            item.card.classList.toggle("is-off", !on);
        }
    };

    const draw = () => {
        queued = false;
        const at = view.p;
        items.forEach(item => place(item, item.index - at));
        const index = Math.max(0, Math.min(count - 1, Math.round(at)));
        if (index !== shown) {
            shown = index;
            if (now) now.textContent = String(index + 1).padStart(2, "0");
        }
        if (bar) bar.style.transform = `scaleX(${Math.max(0, Math.min(1, at / (count - 1))).toFixed(4)})`;
        if (lost) return;
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform2f(uniforms.scale, 2 * view.s / view.width, 2 * view.s / view.height);
        gl.uniform2f(uniforms.size, W, H);
        gl.uniform2f(uniforms.shift, 0, 0);
        gl.uniform4f(uniforms.ink, 0, 0, 0, -1);
        for (let i = count - 1; i >= 0; i -= 1) {
            const item = items[i];
            const d = i - at;
            if (!visible(d)) continue;
            const p = pose(d);
            gl.bindTexture(gl.TEXTURE_2D, item.texture || blank);
            gl.uniform3f(uniforms.rot, p.rx * RAD, p.ry * RAD, p.rz * RAD);
            gl.uniform3f(uniforms.move, p.X, p.Y, p.Z);
            gl.uniform2f(uniforms.bend, p.k, p.c);
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, (SEGMENTS + 1) * 2);
        }
        gl.uniform2f(uniforms.bend, 0, 0);
        items.forEach((item, i) => {
            if (!item.mark || !item.on || item.fade <= 0) return;
            const p = pose(i - at);
            const [wide, tall, drop] = item.box;
            gl.bindTexture(gl.TEXTURE_2D, item.mark);
            gl.uniform2f(uniforms.size, wide, tall);
            gl.uniform2f(uniforms.shift, 0, drop);
            gl.uniform3f(uniforms.rot, p.rx * RAD, p.ry * RAD, p.rz * RAD);
            gl.uniform3f(uniforms.move, p.X, p.Y, p.Z);
            if (item.hot) gl.uniform4f(uniforms.ink, 1, 1, 1, item.fade);
            else gl.uniform4f(uniforms.ink, 234 / 255, 240 / 255, 252 / 255, .9 * item.fade);
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, (SEGMENTS + 1) * 2);
        });
    };

    const redraw = () => {
        if (queued) return;
        queued = true;
        requestAnimationFrame(draw);
    };

    const measure = () => {
        const width = stick.clientWidth;
        const height = stick.clientHeight;
        if (!width || !height) return;
        view.width = width;
        view.height = height;
        ratio = Math.min(2, window.devicePixelRatio || 1);
        const top = stick.getBoundingClientRect().top;
        const first = items[0].label;
        const tag = first ? first.offsetHeight + parseFloat(getComputedStyle(first).marginTop) : 0;
        const room = 2 * (Math.min(height / 2 - (head.getBoundingClientRect().bottom - top), foot.getBoundingClientRect().top - top - height / 2) - tag);
        const wide = width < 760 && height > width ? width * .82 / W : width / 1490;
        view.s = Math.max(.2, Math.min(wide, room / H));
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(height * ratio);
        if (down && held) {
            down.from = unband(view.p, 0, top);
            down.x = down.lx;
            raw = down.from;
        }
        items.forEach(item => {
            item.link.style.width = `${(W * view.s).toFixed(2)}px`;
            item.link.style.height = `${(H * view.s).toFixed(2)}px`;
            upload(item);
            letter(item);
        });
        draw();
    };

    const load = item => {
        const ready = () => {
            if (!item.image.naturalWidth || item.image.currentSrc.startsWith("data:")) return;
            const apply = () => {
                item.ready = true;
                upload(item);
                redraw();
            };
            if (typeof item.image.decode === "function") item.image.decode().then(apply, apply);
            else apply();
        };
        const hint = /url\(["']?([^"')]+)/.exec(item.image.style.getPropertyValue("--lq"));
        item.image.addEventListener("load", ready);
        if (item.image.complete) ready();
        if (!hint) return;
        const tiny = new Image();
        tiny.onload = () => {
            if (item.texture || lost) return;
            const wide = Math.min(tiny.naturalWidth, tiny.naturalHeight * W / H);
            const tall = wide * H / W;
            item.texture = gl.createTexture();
            fill(item.texture, paint(tiny, [(tiny.naturalWidth - wide) / 2, (tiny.naturalHeight - tall) / 2, wide, tall], 128, 72));
            redraw();
        };
        tiny.src = hint[1];
    };

    const sketch = item => {
        if (!item.label || window.matchMedia("(forced-colors: active)").matches) return;
        const url = /url\(["']?([^"')]+)/.exec(item.label.style.getPropertyValue("--et"));
        if (!url) return;
        const art = new Image();
        art.onload = () => {
            item.art = art;
            letter(item);
            redraw();
        };
        art.src = url[1];
    };

    const top = count - 1;
    const unit = () => 1234.5 * view.s;
    let raw = 0;
    let held = false;
    let ticking = false;
    let lastWheel = -1e9;

    const tick = (time, delta) => {
        const dt = Math.min(.05, (delta || 16.7) / 1000);
        if (!held && performance.now() - lastWheel > 140) raw = clamp(raw, 0, top);
        const goal = band(raw, 0, top);
        view.p = held ? goal : chase(view.p, goal, dt);
        if (!held && raw === clamp(raw, 0, top) && Math.abs(goal - view.p) < .0004) {
            view.p = goal;
            ticking = false;
            HX.gsap.ticker.remove(tick);
        }
        draw();
    };

    const run = () => {
        if (ticking) return;
        ticking = true;
        HX.gsap.ticker.add(tick);
    };

    const go = index => {
        if (held) return;
        raw = clamp(Math.round(index), 0, top);
        run();
    };

    let axis = "";
    let sx = 0;
    let sy = 0;
    let stamp = -1e9;

    const wheel = event => {
        if (event.ctrlKey) return;
        const scale = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? view.width : 1;
        const dx = event.deltaX * scale;
        const dy = event.deltaY * scale;
        if (event.timeStamp - stamp > 160) {
            axis = "";
            sx = 0;
            sy = 0;
        }
        stamp = event.timeStamp;
        sx = sx * .8 + Math.abs(dx);
        sy = sy * .8 + Math.abs(dy);
        axis = axisOf(sx, sy, axis);
        const sideways = Math.abs(dx) > Math.abs(dy);
        if (axis !== "x" && !sideways) return;
        event.preventDefault();
        event.stopPropagation();
        if (axis !== "x" || held) return;
        const out = raw < 0 || raw > top;
        raw = clamp(raw + dx / unit() * (out ? .35 : 1), -1, top + 1);
        lastWheel = performance.now();
        run();
    };

    let down = null;
    let suppress = false;

    const press = event => {
        if (!event.isPrimary || (event.pointerType === "mouse" && event.button !== 0)) return;
        const moving = ticking && Math.abs(band(raw, 0, top) - view.p) > .02;
        raw = unband(view.p, 0, top);
        lastWheel = -1e9;
        suppress = moving;
        down = { id: event.pointerId, x: event.clientX, y: event.clientY, from: raw, lx: event.clientX, lt: event.timeStamp, v: 0, moved: false };
    };

    const drag = event => {
        if (!down || event.pointerId !== down.id) return;
        if (event.pointerType === "mouse" && !down.moved && !(event.buttons & 1)) {
            down = null;
            return;
        }
        const dx = event.clientX - down.x;
        if (!down.moved) {
            if (Math.abs(event.clientY - down.y) > Math.abs(dx) + 4) {
                down = null;
                return;
            }
            if (Math.abs(dx) < 7) return;
            down.moved = true;
            down.x = event.clientX;
            down.from = unband(view.p, 0, top);
            raw = down.from;
            held = true;
            stick.setPointerCapture(event.pointerId);
            reel.classList.add("is-dragging");
            run();
        }
        const dt = event.timeStamp - down.lt;
        if (dt > 0) down.v = down.v * .6 + (event.clientX - down.lx) / dt * .4;
        down.lx = event.clientX;
        down.lt = event.timeStamp;
        raw = down.from - (event.clientX - down.x) / unit();
    };

    const release = event => {
        if (!down || event.pointerId !== down.id) return;
        const was = down;
        down = null;
        if (!was.moved) {
            raw = clamp(raw, 0, top);
            run();
            if (suppress) setTimeout(() => { suppress = false; }, 60);
            return;
        }
        held = false;
        reel.classList.remove("is-dragging");
        const still = event.timeStamp - was.lt > 90;
        const fling = still ? 0 : was.v * 1000 * GLIDE / unit();
        raw = clamp(band(raw, 0, top) - fling, 0, top);
        run();
        suppress = true;
        setTimeout(() => { suppress = false; }, 60);
    };

    const key = event => {
        if (event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return;
        const way = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
        if (!way) return;
        event.preventDefault();
        const at = clamp(raw, 0, top);
        const to = clamp(way > 0 ? Math.floor(at + .05) + 1 : Math.ceil(at - .05) - 1, 0, top);
        if (items.some(item => item.link === document.activeElement)) items[to].link.focus({ preventScroll: true });
        go(to);
    };

    reel.classList.add("is-3d");
    stick.insertBefore(canvas, track);

    measure();

    const near = new IntersectionObserver(entries => {
        if (!entries.some(entry => entry.isIntersecting)) return;
        near.disconnect();
        items.forEach(item => {
            item.image.loading = "eager";
            load(item);
            sketch(item);
        });
    }, { rootMargin: "200% 0px" });
    near.observe(reel);

    items.forEach(item => {
        ["pointerenter", "pointerleave"].forEach(type => item.link.addEventListener(type, event => {
            item.hot = type === "pointerenter" && event.pointerType === "mouse";
            redraw();
        }));
        item.link.addEventListener("focus", () => {
            if (item.link.matches(":focus-visible")) go(item.index);
        });
    });
    reel.addEventListener("wheel", wheel, { passive: false });
    reel.addEventListener("keydown", key);
    stick.addEventListener("pointerdown", press);
    stick.addEventListener("pointermove", drag);
    stick.addEventListener("pointerup", release);
    stick.addEventListener("pointercancel", release);
    stick.addEventListener("click", event => {
        if (!suppress) return;
        event.preventDefault();
        event.stopPropagation();
    }, true);
    stick.addEventListener("dragstart", event => event.preventDefault());
    canvas.addEventListener("webglcontextlost", event => {
        event.preventDefault();
        lost = true;
    });
    canvas.addEventListener("webglcontextrestored", () => {
        lost = false;
        items.forEach(item => {
            item.texture = item.mark = null;
            item.source = "";
        });
        setup();
        items.forEach(item => {
            upload(item);
            letter(item);
        });
        redraw();
    });

    new ResizeObserver(() => requestAnimationFrame(measure)).observe(stick);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
    if (HX.ScrollTrigger) HX.ScrollTrigger.refresh();
})();
