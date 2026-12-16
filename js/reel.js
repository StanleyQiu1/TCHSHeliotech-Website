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

    globalThis.HXReel = { pose, project, view };

    if (typeof document === "undefined") return;

    const HX = window.HX;
    const reel = document.querySelector("#featured.hx-reel");
    if (!reel || !HX || HX.reduced || !HX.gsap || !HX.ScrollTrigger) return;

    const stick = reel.querySelector(".hx-reel-stick");
    const head = reel.querySelector(".hx-reel-head .hx-h");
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
        uniform vec2 scale;
        out vec2 tc;
        vec2 turn(vec2 v, float a) {
            return vec2(v.x * cos(a) - v.y * sin(a), v.x * sin(a) + v.y * cos(a));
        }
        void main() {
            vec3 q = vec3(uv.x * size.x * .5, uv.y * size.y * .5 + bend.y * uv.x * uv.x, bend.x * uv.x * uv.x);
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
        out vec4 color;
        void main() {
            color = vec4(texture(map, tc).rgb, 1.);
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
        ["size", "rot", "move", "bend", "scale"].forEach(name => {
            uniforms[name] = gl.getUniformLocation(program, name);
        });
        gl.uniform2f(uniforms.size, W, H);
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
        return { index, card, link, image, texture: null, source: "", size: 0, on: null };
    });

    let ratio = 1;
    let trigger = null;
    let shown = -1;
    let queued = false;

    const upload = item => {
        const { image } = item;
        const nw = image.naturalWidth;
        const nh = image.naturalHeight;
        if (lost || !nw || !view.width) return;
        const cropW = Math.min(nw, nh * W / H);
        const cropH = cropW * H / W;
        const limit = Math.min(2560, gl.getParameter(gl.MAX_TEXTURE_SIZE));
        const size = Math.max(2, Math.round(Math.min(limit, cropW, W * view.s * ratio * 1.25)));
        const source = image.currentSrc || image.src;
        if (item.texture && item.source === source && Math.abs(size - item.size) < item.size * .12) return;
        const sheet = document.createElement("canvas");
        sheet.width = size;
        sheet.height = Math.max(2, Math.round(size * H / W));
        const pen = sheet.getContext("2d");
        pen.imageSmoothingQuality = "high";
        pen.drawImage(image, (nw - cropW) / 2, (nh - cropH) / 2, cropW, cropH, 0, 0, sheet.width, sheet.height);
        if (!item.texture) item.texture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, item.texture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        const sharp = gl.getExtension("EXT_texture_filter_anisotropic");
        if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8);
        item.source = source;
        item.size = size;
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
        const room = 2 * Math.min(height / 2 - (head.getBoundingClientRect().bottom - top), foot.getBoundingClientRect().top - top - height / 2);
        const wide = width < 760 && height > width ? width * .82 / W : width / 1490;
        view.s = Math.max(.2, Math.min(wide, room / H));
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(height * ratio);
        items.forEach(item => {
            item.link.style.width = `${(W * view.s).toFixed(2)}px`;
            item.link.style.height = `${(H * view.s).toFixed(2)}px`;
            upload(item);
        });
        draw();
    };

    const load = item => {
        const ready = () => {
            if (!item.image.naturalWidth) return;
            const apply = () => {
                upload(item);
                redraw();
            };
            if (typeof item.image.decode === "function") item.image.decode().then(apply, apply);
            else apply();
        };
        item.image.addEventListener("load", ready);
        if (item.image.complete) ready();
    };

    const step = () => (trigger.end - trigger.start) / (count - 1);

    const go = index => {
        const target = Math.max(0, Math.min(count - 1, index));
        HX.scrollTo(trigger.start + target * step());
    };

    const wheel = event => {
        if (event.ctrlKey) return;
        const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? view.width : 1;
        const dx = event.deltaX * unit;
        const dy = event.deltaY * unit;
        if (!dx || Math.abs(dx) < Math.abs(dy)) return;
        event.preventDefault();
        event.stopPropagation();
        const from = HX.lenis ? HX.lenis.targetScroll : window.scrollY;
        if (from < trigger.start - 2 || from > trigger.end + 2) return;
        const to = Math.max(trigger.start, Math.min(trigger.end, from + dx * step() / (W * view.s)));
        if (HX.lenis) HX.lenis.scrollTo(to, { programmatic: false, lerp: HX.lenis.options.lerp });
        else window.scrollTo(0, to);
    };

    const key = event => {
        if (event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return;
        const way = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
        if (!way) return;
        const pinned = window.scrollY >= trigger.start - 2 && window.scrollY <= trigger.end + 2;
        if (!reel.contains(event.target) && !(pinned && event.target === document.body)) return;
        event.preventDefault();
        const from = ((HX.lenis ? HX.lenis.targetScroll : window.scrollY) - trigger.start) / step();
        go(way > 0 ? Math.floor(from + .05) + 1 : Math.ceil(from - .05) - 1);
    };

    reel.classList.add("is-3d");
    stick.insertBefore(canvas, track);

    const state = { p: 0 };
    trigger = HX.gsap.to(state, {
        p: count - 1,
        ease: "none",
        onUpdate: () => {
            view.p = state.p;
            draw();
        },
        scrollTrigger: {
            trigger: reel,
            start: "top top",
            end: "bottom bottom",
            scrub: .3
        }
    }).scrollTrigger;

    measure();

    const near = new IntersectionObserver(entries => {
        if (!entries.some(entry => entry.isIntersecting)) return;
        near.disconnect();
        items.forEach(item => {
            item.image.loading = "eager";
            load(item);
        });
    }, { rootMargin: "400% 0px" });
    near.observe(reel);

    items.forEach(item => {
        item.link.addEventListener("focus", () => {
            if (item.link.matches(":focus-visible")) requestAnimationFrame(() => go(item.index));
        });
    });
    reel.addEventListener("wheel", wheel, { passive: false });
    document.addEventListener("keydown", key);
    canvas.addEventListener("webglcontextlost", event => {
        event.preventDefault();
        lost = true;
    });
    canvas.addEventListener("webglcontextrestored", () => {
        lost = false;
        items.forEach(item => { item.texture = null; });
        setup();
        items.forEach(upload);
        redraw();
    });

    new ResizeObserver(() => requestAnimationFrame(measure)).observe(stick);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
    HX.ScrollTrigger.refresh();
})();
