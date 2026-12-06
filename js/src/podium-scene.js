import {
    AdditiveBlending,
    CanvasTexture,
    Color,
    DirectionalLight,
    ExtrudeGeometry,
    Fog,
    Group,
    HemisphereLight,
    LatheGeometry,
    Mesh,
    MeshBasicMaterial,
    MeshStandardMaterial,
    NeutralToneMapping,
    PerspectiveCamera,
    PlaneGeometry,
    Scene,
    SphereGeometry,
    SplineCurve,
    SRGBColorSpace,
    TorusGeometry,
    Vector2,
    Vector3,
    WebGLRenderer
} from "three";
import { BOUNDS, FIGURE, KICK, LANES, RAMP, REACH, SPOTS, STEP, surfaceUnder } from "./podium-choreo.js";
import { DIGITS } from "./podium-glyphs.js";
import { glyphShapes, roundedBox } from "./podium-shapes.js";

const PALETTE = {
    ink: new Color("#06143f"),
    deep: new Color("#0a2472"),
    cobalt: new Color("#0f3fb5"),
    tint: new Color("#eaf0fc"),
    amber: new Color("#ff9f1c"),
    gold: new Color("#ffad33"),
    backdrop: new Color("#0d359d")
};
const mix = (a, b, t) => a.clone().lerp(b, t);
export const MEDALS = [new Color("#ffb547"), new Color("#d6dff0"), new Color("#a8643a")];
const OUR_MEDALS = [new Color("#ffe2a8"), MEDALS[1], MEDALS[2]];
const medalFor = (figure, spot) => (figure === 0 ? OUR_MEDALS : MEDALS)[spot];
const TEXT_GAP = 24;
const FLOOR_LIFT = 48;
const PHONE_WIDTH = 600;
const FLOOR_SHADOW = { spread: 1.1, opacity: 0.9, settle: 0.25 };
const lerp = (a, b, t) => a + (b - a) * t;
const CANVAS_PAD = 28;
const GROUND = { width: STEP.width * 3 + 0.9, depth: STEP.depth + 1.3 };

function bodyProfile() {
    const curve = new SplineCurve([
        new Vector2(0.0, 0.0),
        new Vector2(0.2, 0.0),
        new Vector2(0.209, 0.007),
        new Vector2(0.21, 0.028),
        new Vector2(0.2, 0.038),
        new Vector2(0.13, 0.046),
        new Vector2(0.096, 0.068),
        new Vector2(0.076, 0.13),
        new Vector2(0.084, 0.25),
        new Vector2(0.112, 0.39),
        new Vector2(0.124, 0.47),
        new Vector2(0.114, 0.55),
        new Vector2(0.092, 0.62),
        new Vector2(0.096, 0.69),
        new Vector2(0.122, 0.79),
        new Vector2(0.152, 0.875),
        new Vector2(0.166, 0.925),
        new Vector2(0.16, 0.958),
        new Vector2(0.128, 0.982),
        new Vector2(0.084, 1.0),
        new Vector2(0.06, 1.03),
        new Vector2(0.056, 1.07),
        new Vector2(0.0, 1.08)
    ]);
    return curve.getSpacedPoints(110);
}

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
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 256;
    const ctx = canvas.getContext("2d");
    const gradient = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    gradient.addColorStop(0, "rgba(255,255,255,0.0)");
    gradient.addColorStop(0.5, "rgba(255,255,255,0.18)");
    gradient.addColorStop(0.7, "rgba(255,255,255,1)");
    gradient.addColorStop(0.76, "rgba(255,255,255,0.35)");
    gradient.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 256, 256);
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

const HEAD = { radius: 0.13, y: 1.185 };
const WAIST = 0.62;
const BAND = { radius: 0.1, tube: 0.019 };

function makeFigure(look, shadowMap, haloMap) {
    const group = new Group();
    const lean = new Group();
    group.add(lean);
    const satin = new MeshStandardMaterial({ color: look.body, roughness: look.roughness, metalness: look.metalness });
    lean.add(new Mesh(new LatheGeometry(bodyProfile(), 64), satin));
    const helmet = new Mesh(new SphereGeometry(HEAD.radius, 48, 32), new MeshStandardMaterial({ color: look.helmet, roughness: look.roughness - 0.12, metalness: look.metalness }));
    helmet.scale.set(1, 1.05, 1);
    helmet.position.y = HEAD.y;
    lean.add(helmet);
    const visor = new Mesh(
        new SphereGeometry(HEAD.radius * 1.035, 48, 8, Math.PI * 0.14, Math.PI * 0.72, Math.PI * 0.42, Math.PI * 0.15),
        new MeshStandardMaterial({ color: look.visor, roughness: 0.2, metalness: 0.2, emissive: look.visor, emissiveIntensity: look.visorGlow })
    );
    visor.scale.set(1, 1.05, 1);
    visor.position.y = HEAD.y;
    lean.add(visor);
    const medalMaterial = new MeshStandardMaterial({ color: MEDALS[0].clone(), roughness: 0.4, metalness: 0.85, emissive: MEDALS[0].clone(), emissiveIntensity: 0.32, toneMapped: false });
    const band = new Mesh(new TorusGeometry(BAND.radius, BAND.tube, 16, 64), medalMaterial);
    band.rotation.x = Math.PI / 2;
    band.position.y = WAIST;
    lean.add(band);
    const shadow = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: shadowMap, transparent: true, depthWrite: false, opacity: 0.75 }));
    shadow.rotation.x = -Math.PI / 2;
    shadow.renderOrder = 1;
    const halo = new Mesh(new PlaneGeometry(0.62, 0.62), new MeshBasicMaterial({ map: haloMap, color: MEDALS[0].clone(), transparent: true, depthWrite: false, blending: AdditiveBlending, opacity: 0, toneMapped: false }));
    halo.rotation.x = -Math.PI / 2;
    halo.renderOrder = 2;
    return { group, lean, medalMaterial, shadow, halo };
}

function makeSteps(scene, shadowMap) {
    const stepMaterial = new MeshStandardMaterial({ color: mix(PALETTE.ink, PALETTE.deep, 0.55), roughness: 0.46, metalness: 0.05 });
    const edgeMaterial = new MeshBasicMaterial({ color: PALETTE.amber, toneMapped: false });
    const numeralMaterial = new MeshStandardMaterial({ color: PALETTE.amber, roughness: 0.32, metalness: 0.2, emissive: PALETTE.amber, emissiveIntensity: 0.3 });
    const ground = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: shadowMap, transparent: true, depthWrite: false, opacity: 0.9 }));
    ground.rotation.x = -Math.PI / 2;
    ground.scale.set(GROUND.width, GROUND.depth, 1);
    ground.position.y = 0.001;
    scene.add(ground);
    SPOTS.forEach((spot, index) => {
        const box = new Mesh(roundedBox(STEP.width, spot.h, STEP.depth, 3, 0.05), stepMaterial);
        box.position.set(spot.x, spot.h / 2, 0);
        scene.add(box);
        const edge = new Mesh(roundedBox(STEP.width - 0.16, 0.014, 0.014, 1, 0.006), edgeMaterial);
        edge.position.set(spot.x, spot.h - 0.055, STEP.depth / 2 + 0.002);
        scene.add(edge);
        const numeral = new Mesh(numeralGeometry(String(index + 1), Math.min(0.2, spot.h * 0.42)), numeralMaterial);
        numeral.position.set(spot.x, (spot.h - 0.07) / 2, STEP.depth / 2 - 0.004);
        scene.add(numeral);
    });
}

function restPoints() {
    const points = [];
    SPOTS.forEach(spot => {
        for (const sx of [-1, 1]) {
            for (const sz of [-1, 1]) {
                points.push(new Vector3(spot.x + (sx * STEP.width) / 2, 0, (sz * STEP.depth) / 2));
                points.push(new Vector3(spot.x + (sx * STEP.width) / 2, spot.h, (sz * STEP.depth) / 2));
            }
            points.push(new Vector3(spot.x + sx * FIGURE.radius * 0.6, spot.h + FIGURE.height, 0));
        }
    });
    return points;
}

function travelPoints() {
    const points = [];
    const xs = SPOTS.map(spot => spot.x);
    const ledge = STEP.depth / 2 + FIGURE.radius + RAMP * 0.3;
    const lanes = [BOUNDS.front, ...LANES.back.map(z => z - KICK.reach)];
    for (let x = -BOUNDS.x; x <= BOUNDS.x + 1e-6; x += BOUNDS.x / 3) {
        for (const z of lanes) {
            points.push(new Vector3(x, FIGURE.height, z));
            points.push(new Vector3(x + FIGURE.radius, 0, z + Math.sign(z) * FIGURE.radius));
            points.push(new Vector3(x - FIGURE.radius, 0, z + Math.sign(z) * FIGURE.radius));
        }
    }
    for (const x of xs) {
        for (const z of [-ledge, 0, ledge]) points.push(new Vector3(x, REACH + FIGURE.height, z));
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

export async function createScene(section, { gsap }) {
    const stage = section.querySelector(".hx-podium-stage");
    const stick = section.querySelector(".hx-podium-stick");
    const head = section.querySelector(".hx-podium-head");
    const foot = section.querySelector(".hx-podium-foot");
    const support = probeWebGL();
    if (!support) return null;
    await breathe();
    const { software } = support;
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
    makeSteps(scene, shadowMap);
    await breathe();

    const rival = mix(PALETTE.deep, PALETTE.ink, 0.25);
    const looks = [
        { body: PALETTE.gold, helmet: PALETTE.gold, visor: PALETTE.cobalt, visorGlow: 0.25, roughness: 0.45, metalness: 0.18 },
        { body: rival, helmet: mix(rival, PALETTE.tint, 0.06), visor: PALETTE.ink, visorGlow: 0, roughness: 0.55, metalness: 0.08 },
        { body: rival, helmet: mix(rival, PALETTE.tint, 0.06), visor: PALETTE.ink, visorGlow: 0, roughness: 0.55, metalness: 0.08 }
    ];
    const figures = looks.map(look => {
        const figure = makeFigure(look, shadowMap, haloMap);
        scene.add(figure.group, figure.shadow, figure.halo);
        return figure;
    });
    await breathe();

    const camera = new PerspectiveCamera(28, 1, 0.1, 80);
    const aim = new Vector3(0, 1.0, 0.35);
    const direction = new Vector3();
    const rest = restPoints();
    const travel = travelPoints();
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
            return still.maxX - still.minX <= roomWidth && moving.maxX - moving.minX <= width - 8 && floor - reachTop <= roomHeight;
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
        const figureTop = new Vector3(SPOTS[0].x, SPOTS[0].h + FIGURE.height, 0).project(camera);
        const figureFoot = new Vector3(SPOTS[0].x, SPOTS[0].h, 0).project(camera);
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

    const fromColors = figures.map(figure => figure.medalMaterial.color.clone());
    const toColors = figures.map((figure, i) => medalFor(i, 0).clone());
    const pose = (positions, velocity, landing) => {
        positions.forEach((p, i) => {
            const figure = figures[i];
            figure.group.position.set(p.x, p.y, p.z);
            const v = velocity ? velocity[i] : { x: 0, z: 0 };
            figure.lean.rotation.z = Math.max(-0.12, Math.min(0.12, -v.x * 0.03));
            figure.lean.rotation.x = Math.max(-0.1, Math.min(0.1, v.z * 0.025));
            figure.medalMaterial.color.copy(fromColors[i]).lerp(toColors[i], landing[i]);
            figure.medalMaterial.emissive.copy(figure.medalMaterial.color);
            const surface = surfaceUnder(p.x, p.z);
            const above = Math.max(0, p.y - surface);
            const fade = Math.max(0, 1 - above / 0.9);
            figure.shadow.position.set(p.x, surface + 0.003, p.z);
            const grounded = surface === 0 ? Math.max(0, 1 - above / FLOOR_SHADOW.settle) : 0;
            const spread = lerp(0.7 + above * 0.5, FLOOR_SHADOW.spread, grounded);
            figure.shadow.scale.set(spread, spread * 0.92, 1);
            figure.shadow.material.opacity = lerp(0.7 * fade * fade, FLOOR_SHADOW.opacity, grounded);
            figure.halo.position.set(p.x, surface + 0.006, p.z);
            figure.halo.material.color.copy(figure.medalMaterial.color);
            figure.halo.material.opacity = 0.9 * Math.pow(landing[i], 3) * Math.max(0, 1 - above / 0.05);
        });
    };
    const aimMedals = (spots, instant) => {
        figures.forEach((figure, i) => {
            fromColors[i].copy(figure.medalMaterial.color);
            toColors[i].copy(medalFor(i, spots[i]));
            if (instant) fromColors[i].copy(toColors[i]);
        });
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
        if (object.isMesh) meshes.push(object);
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

    return { canvas, pose, aimMedals, render, resize, frame: () => frame, camera };
}
