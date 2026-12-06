import {
    AdditiveBlending,
    BufferAttribute,
    BufferGeometry,
    CanvasTexture,
    Color,
    DirectionalLight,
    ExtrudeGeometry,
    Fog,
    HemisphereLight,
    Mesh,
    NormalBlending,
    MeshBasicMaterial,
    MeshStandardMaterial,
    NeutralToneMapping,
    PerspectiveCamera,
    PlaneGeometry,
    Points,
    Scene,
    ShaderMaterial,
    SRGBColorSpace,
    Vector3,
    WebGLRenderer
} from "three";
import { FIGURE, SCRUB, TRAIL } from "./podium-choreo.js";
import { MOTE_FRAGMENT, PARTICLE_FRAGMENT, motesVertex, particleVertex } from "./podium-shader.js";
import { DIGITS } from "./podium-glyphs.js";
import { glyphShapes, roundedBox } from "./podium-shapes.js";

const PALETTE = {
    ink: new Color("#06143f"),
    deep: new Color("#0a2472"),
    cobalt: new Color("#0f3fb5"),
    tint: new Color("#eaf0fc"),
    amber: new Color("#ff9f1c"),
    gold: new Color("#ffad33"),
    backdrop: new Color("#0d359d"),
    glow: new Color("#3d6ae0")
};
const mix = (a, b, t) => a.clone().lerp(b, t);
const TEXT_GAP = 24;
const FLOOR_LIFT = 48;
const PHONE_WIDTH = 600;
const lerp = (a, b, t) => a + (b - a) * t;
const CANVAS_PAD = 28;
const SPRITE_PX = 1.5;
const COVERAGE = 0.9;

function shadowTexture() {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext("2d");
    const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, "rgba(2,8,23,0.85)");
    gradient.addColorStop(0.45, "rgba(2,8,23,0.4)");
    gradient.addColorStop(1, "rgba(2,8,23,0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    return texture;
}

function haloTexture() {
    const size = 256;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext("2d");
    const image = ctx.createImageData(size, size);
    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            const r = Math.min(1, Math.hypot(x - size / 2, y - size / 2) / (size / 2));
            const fall = Math.pow(1 - r * r, 2.2);
            const alpha = Math.max(0, Math.min(255, fall * 255 + (Math.random() - 0.5) * 3));
            const i = (y * size + x) * 4;
            image.data[i] = image.data[i + 1] = image.data[i + 2] = 255;
            image.data[i + 3] = alpha;
        }
    }
    ctx.putImageData(image, 0, 0);
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    return texture;
}

function numeralGeometry(char, capHeight) {
    const geometry = new ExtrudeGeometry(glyphShapes(DIGITS[char].d), { depth: 40, bevelEnabled: true, bevelThickness: 10, bevelSize: 8, bevelSegments: 2, curveSegments: 6 });
    const scale = capHeight / 669;
    geometry.scale(scale, scale, scale);
    geometry.computeBoundingBox();
    const box = geometry.boundingBox;
    geometry.translate(-(box.min.x + box.max.x) / 2, -(box.min.y + box.max.y) / 2, -box.min.z);
    return geometry;
}

function makeSteps(scene, shadowMap, { spots, step }) {
    const stepMaterial = new MeshStandardMaterial({ color: mix(PALETTE.ink, PALETTE.deep, 0.55), roughness: 0.46, metalness: 0.05 });
    const edgeMaterial = new MeshBasicMaterial({ color: PALETTE.amber, toneMapped: false });
    const numeralMaterial = new MeshStandardMaterial({ color: PALETTE.amber, roughness: 0.32, metalness: 0.2, emissive: PALETTE.amber, emissiveIntensity: 0.3 });
    const ground = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: shadowMap, transparent: true, depthWrite: false, opacity: 0.9 }));
    ground.rotation.x = -Math.PI / 2;
    ground.scale.set(step.width * 3 + 0.9, step.depth + 1.3, 1);
    ground.position.y = 0.001;
    scene.add(ground);
    spots.forEach((spot, index) => {
        const box = new Mesh(roundedBox(step.width, spot.h, step.depth, 3, 0.05), stepMaterial);
        box.position.set(spot.x, spot.h / 2, 0);
        scene.add(box);
        const edge = new Mesh(roundedBox(step.width - 0.16, 0.014, 0.014, 1, 0.006), edgeMaterial);
        edge.position.set(spot.x, spot.h - 0.055, step.depth / 2 + 0.002);
        scene.add(edge);
        const numeral = new Mesh(numeralGeometry(String(index + 1), Math.min(0.2, spot.h * 0.42)), numeralMaterial);
        numeral.position.set(spot.x, (spot.h - 0.07) / 2, step.depth / 2 - 0.004);
        scene.add(numeral);
    });
}

function restPoints({ spots, step }) {
    const points = [];
    spots.forEach(spot => {
        for (const sx of [-1, 1]) {
            for (const sz of [-1, 1]) {
                points.push(new Vector3(spot.x + (sx * step.width) / 2, 0, (sz * step.depth) / 2));
                points.push(new Vector3(spot.x + (sx * step.width) / 2, spot.h, (sz * step.depth) / 2));
            }
            points.push(new Vector3(spot.x + sx * FIGURE.radius * 0.8, spot.h + FIGURE.height, 0));
        }
    });
    return points;
}

function travelPoints({ bounds, top }) {
    const points = [];
    for (const x of [-bounds.x, 0, bounds.x]) {
        for (const z of [-bounds.z, bounds.z]) {
            points.push(new Vector3(x, top, z));
            points.push(new Vector3(x, 0.3, z));
        }
    }
    return points;
}

function probeWebGL() {
    const probe = document.createElement("canvas").getContext("webgl2");
    if (!probe) return null;
    const info = probe.getExtension("WEBGL_debug_renderer_info");
    const name = info ? String(probe.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
    const lose = probe.getExtension("WEBGL_lose_context");
    if (lose) lose.loseContext();
    return { software: /swiftshader|llvmpipe|software|basic render/i.test(name) };
}

const breathe = () => new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve, 0)));

export async function createScene(section, { gsap, layout, build }) {
    const stage = section.querySelector(".hx-podium-stage");
    const stick = section.querySelector(".hx-podium-stick");
    const head = section.querySelector(".hx-podium-head");
    const foot = section.querySelector(".hx-podium-foot");
    const support = probeWebGL();
    if (!support) return null;
    await breathe();
    const { software } = support;
    const { figure, motes } = build(software);
    let renderer;
    try {
        renderer = new WebGLRenderer({ antialias: !software, alpha: true });
    } catch (error) {
        return null;
    }
    renderer.setPixelRatio(software ? 0.75 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = SRGBColorSpace;
    renderer.toneMapping = NeutralToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setClearColor(0x000000, 0);
    const canvas = renderer.domElement;
    canvas.setAttribute("aria-hidden", "true");
    await breathe();

    const scene = new Scene();
    scene.fog = new Fog(PALETTE.backdrop, 10, 30);
    scene.add(new HemisphereLight(PALETTE.tint, new Color("#020817"), 1.3));
    const key = new DirectionalLight(0xffffff, 2.4);
    key.position.set(3, 6, 6);
    scene.add(key);
    const rim = new DirectionalLight(new Color("#3d6ae0"), 3);
    rim.position.set(-5, 4, -5);
    scene.add(rim);
    const warm = new DirectionalLight(PALETTE.amber, 0.8);
    warm.position.set(1, 0.6, 6);
    scene.add(warm);

    const shadowMap = shadowTexture();
    const haloMap = haloTexture();
    makeSteps(scene, shadowMap, layout);
    await breathe();

    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(figure.position, 3));
    geometry.setAttribute("aNormal", new BufferAttribute(figure.normal, 3));
    geometry.setAttribute("aSeed", new BufferAttribute(figure.seed, 4));
    geometry.setAttribute("aMeta", new BufferAttribute(figure.meta, 4));
    const trail = new Float32Array(TRAIL * 2);
    const uniforms = { uTime: { value: 0 }, uScale: { value: 1 }, uDpr: { value: renderer.getPixelRatio() }, uDir: { value: 0 }, uActive: { value: 0 }, uAlpha: { value: 1 }, uSize: { value: 0.0065 }, uTrail: { value: trail } };
    const particleMaterial = new ShaderMaterial({ uniforms, vertexShader: particleVertex(layout), fragmentShader: PARTICLE_FRAGMENT, transparent: true, depthWrite: false, blending: NormalBlending });
    const particles = new Points(geometry, particleMaterial);
    particles.frustumCulled = false;
    particles.renderOrder = 3;
    scene.add(particles);

    const moteGeometry = new BufferGeometry();
    moteGeometry.setAttribute("position", new BufferAttribute(motes.position, 3));
    moteGeometry.setAttribute("aSeed", new BufferAttribute(motes.seed, 4));
    moteGeometry.setAttribute("aMote", new BufferAttribute(motes.mote, 4));
    const moteUniforms = { uTime: uniforms.uTime, uScale: uniforms.uScale, uDpr: uniforms.uDpr, uActive: uniforms.uActive, uAlpha: { value: 0.8 }, uTrail: uniforms.uTrail };
    const moteMaterial = new ShaderMaterial({ uniforms: moteUniforms, vertexShader: motesVertex(layout), fragmentShader: MOTE_FRAGMENT, transparent: true, depthWrite: false, blending: AdditiveBlending });
    const dust = new Points(moteGeometry, moteMaterial);
    dust.frustumCulled = false;
    dust.renderOrder = 4;
    scene.add(dust);

    const haze = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: haloMap, color: PALETTE.glow, transparent: true, depthWrite: false, blending: AdditiveBlending, opacity: 0.5, toneMapped: false, fog: false }));
    haze.scale.set(2.5, 1.55, 1);
    haze.renderOrder = 1;
    scene.add(haze);
    const core = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: haloMap, color: PALETTE.amber, transparent: true, depthWrite: false, blending: AdditiveBlending, opacity: 0.16, toneMapped: false, fog: false }));
    core.scale.set(1.0, 1.1, 1);
    core.renderOrder = 1;
    scene.add(core);
    const pad = new Mesh(new PlaneGeometry(1.5, 1.5), new MeshBasicMaterial({ map: haloMap, color: PALETTE.amber, transparent: true, depthWrite: false, blending: AdditiveBlending, opacity: 0, toneMapped: false }));
    pad.rotation.x = -Math.PI / 2;
    pad.renderOrder = 2;
    scene.add(pad);
    await breathe();

    const camera = new PerspectiveCamera(28, 1, 0.1, 80);
    const aim = new Vector3(0, 1.0, 0.35);
    const direction = new Vector3();
    const rest = restPoints(layout);
    const travel = travelPoints(layout);
    const projected = new Vector3();

    const bounds = (points, width, height) => {
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        for (const point of points) {
            projected.copy(point).project(camera);
            const px = ((projected.x + 1) / 2) * width;
            const py = ((1 - projected.y) / 2) * height;
            minX = Math.min(minX, px); maxX = Math.max(maxX, px);
            minY = Math.min(minY, py); maxY = Math.max(maxY, py);
        }
        return { minX, maxX, minY, maxY };
    };
    const place = distance => {
        camera.position.copy(aim).addScaledVector(direction, distance);
        camera.lookAt(aim);
        camera.updateMatrixWorld();
    };

    let size = { width: 0, height: 0 };
    let frame = {};
    const fit = () => {
        const width = stage.clientWidth;
        const height = stage.clientHeight;
        if (!width || !height) return false;
        const stickBox = stick.getBoundingClientRect();
        const top = head.getBoundingClientRect().bottom - stickBox.top + TEXT_GAP;
        const portrait = width / height < 0.8;
        const phone = portrait && width <= PHONE_WIDTH;
        const bottom = foot.getBoundingClientRect().top - stickBox.top - (phone ? FLOOR_LIFT : 12);
        const sidePad = Math.max(8, width * 0.025);
        const roomWidth = width - sidePad * 2;
        const roomHeight = Math.max(80, bottom - top);
        camera.aspect = width / height;
        direction.set(0, portrait ? 0.4 : 0.3, 1).normalize();
        camera.clearViewOffset();
        camera.updateProjectionMatrix();
        const fits = distance => {
            place(distance);
            const still = bounds(rest, width, height);
            const moving = bounds(travel, width, height);
            const reachTop = Math.min(still.minY, moving.minY);
            const floor = Math.max(still.maxY, moving.maxY);
            return still.maxX - still.minX <= roomWidth && moving.maxX - moving.minX <= width - 14 && floor - reachTop <= roomHeight;
        };
        let near = 2;
        let far = 80;
        for (let i = 0; i < 40; i++) {
            const mid = (near + far) / 2;
            if (fits(mid)) far = mid;
            else near = mid;
        }
        place(far);
        scene.fog.near = far - 0.5;
        scene.fog.far = far + 14;
        const still = bounds(rest, width, height);
        const moving = bounds(travel, width, height);
        const union = {
            minX: Math.min(still.minX, moving.minX),
            maxX: Math.max(still.maxX, moving.maxX),
            minY: Math.min(still.minY, moving.minY),
            maxY: Math.max(still.maxY, moving.maxY)
        };
        const spare = Math.max(0, roomHeight - (union.maxY - union.minY));
        const shift = phone ? union.maxY - bottom : union.minY - (top + spare * (portrait ? 0.3 : 0.42));
        const rect = {
            x: Math.max(0, Math.floor(union.minX - CANVAS_PAD)),
            y: Math.max(0, Math.floor(union.minY - shift - CANVAS_PAD))
        };
        rect.width = Math.min(width, Math.ceil(union.maxX + CANVAS_PAD)) - rect.x;
        rect.height = Math.min(height, Math.ceil(union.maxY - shift + CANVAS_PAD)) - rect.y;
        renderer.setSize(rect.width, rect.height, false);
        Object.assign(canvas.style, { left: `${rect.x}px`, top: `${rect.y}px`, width: `${rect.width}px`, height: `${rect.height}px` });
        camera.setViewOffset(width, height, rect.x, rect.y + shift, rect.width, rect.height);
        camera.updateProjectionMatrix();
        size = { width, height };
        uniforms.uScale.value = (renderer.getPixelRatio() * height) / (2 * Math.tan((camera.fov * Math.PI) / 360));
        const figurePx = ((new Vector3(0, layout.spots[0].h + FIGURE.height, 0).project(camera).y - new Vector3(0, layout.spots[0].h, 0).project(camera).y) / 2) * rect.height;
        const overlap = (figure.count * SPRITE_PX * SPRITE_PX * 0.45) / Math.max(1, figurePx * figurePx * 0.28);
        uniforms.uAlpha.value = Math.min(0.9, Math.max(0.05, 1 - Math.pow(1 - COVERAGE, 1 / overlap)));
        const figureTop = new Vector3(layout.spots[0].x, layout.spots[0].h + FIGURE.height, 0).project(camera);
        const figureFoot = new Vector3(layout.spots[0].x, layout.spots[0].h, 0).project(camera);
        frame = {
            top: Math.round(top),
            reachTop: Math.round(union.minY - shift),
            restTop: Math.round(still.minY - shift),
            floor: Math.round(union.maxY - shift),
            bottom: Math.round(bottom),
            figure: Math.round(((figureTop.y - figureFoot.y) / 2) * rect.height)
        };
        stick.style.setProperty("--floor", `${Math.round(still.maxY - shift)}px`);
        return true;
    };

    const draw = (path, s, now) => {
        path.trail(s, trail);
        let widest = 0;
        for (let k = 1; k < trail.length; k += 2) widest = Math.max(widest, trail[k]);
        uniforms.uActive.value = widest > SCRUB.glow ? 1 : 0;
        uniforms.uDir.value = path.direction(s);
        uniforms.uTime.value = now;
        const mid = path.channel(s, 0.5);
        const base = layout.floorHeight(mid.x);
        pad.position.set(mid.x, base + 0.004, 0);
        pad.material.opacity = 0.04 * (1 - mid.w);
        haze.position.set(mid.x, base + FIGURE.height * 0.78, -0.45);
        haze.material.opacity = 0.5 * (1 - 0.65 * mid.w);
        core.position.set(mid.x, base + FIGURE.height * 0.8, -0.3);
        core.material.opacity = 0.16 * (1 - 0.8 * mid.w);
    };

    let ready = false;
    const render = () => {
        if (!size.width) return;
        renderer.render(scene, camera);
        if (!ready) {
            ready = true;
            section.classList.add("is-ready");
            if (gsap) gsap.fromTo(canvas, { opacity: 0 }, { opacity: 1, duration: 0.9, ease: "power2.out" });
            else canvas.style.opacity = "1";
        }
    };

    let measured = "";
    const resize = () => {
        const key = `${stage.clientWidth}x${stage.clientHeight}x${head.offsetHeight}`;
        if (key === measured) return;
        measured = key;
        if (fit()) render();
    };
    stage.append(canvas);
    fit();
    if (renderer.extensions.has("KHR_parallel_shader_compile")) await renderer.compileAsync(scene, camera);
    const WARM = 2;
    const meshes = [];
    scene.traverse(object => {
        if (object.isLight) object.layers.enable(WARM);
        if (object.isMesh || object.isPoints) meshes.push(object);
    });
    camera.layers.set(WARM);
    for (const mesh of meshes) {
        mesh.layers.enable(WARM);
        renderer.render(scene, camera);
        mesh.layers.disable(WARM);
        await breathe();
    }
    camera.layers.set(0);
    renderer.clear();
    const observer = new ResizeObserver(resize);
    observer.observe(stage);
    observer.observe(head);

    return { canvas, draw, render, resize, frame: () => frame, camera, count: figure.count, motes: motes.count, software, uniforms };
}
