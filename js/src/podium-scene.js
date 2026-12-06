import {
    CanvasTexture,
    Color,
    CylinderGeometry,
    DirectionalLight,
    ExtrudeGeometry,
    Group,
    HemisphereLight,
    LatheGeometry,
    Mesh,
    MeshBasicMaterial,
    MeshStandardMaterial,
    NeutralToneMapping,
    PerspectiveCamera,
    PlaneGeometry,
    PMREMGenerator,
    Scene,
    SphereGeometry,
    SplineCurve,
    SRGBColorSpace,
    TorusGeometry,
    Vector2,
    Vector3,
    WebGLRenderer
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { SVGLoader } from "three/examples/jsm/loaders/SVGLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { FIGURE, LANES, LIFT, SPOTS, STEP, surfaceUnder } from "./podium-choreo.js";
import { DIGITS } from "./podium-glyphs.js";

const PALETTE = {
    ink: new Color("#06143f"),
    deep: new Color("#0a2472"),
    cobalt: new Color("#0f3fb5"),
    tint: new Color("#eaf0fc"),
    amber: new Color("#ff9f1c")
};
const mix = (a, b, t) => a.clone().lerp(b, t);
export const MEDALS = [new Color("#ffa41f"), new Color("#d5dcec"), new Color("#a2582c")];
const TEXT_GAP = 24;
const CANVAS_PAD = 28;
const GROUND = { width: STEP.width * 3 + 0.9, depth: STEP.depth + 1.3 };

function bodyProfile() {
    const curve = new SplineCurve([
        new Vector2(0.0, 0.0),
        new Vector2(0.3, 0.0),
        new Vector2(0.318, 0.022),
        new Vector2(0.3, 0.055),
        new Vector2(0.22, 0.085),
        new Vector2(0.175, 0.15),
        new Vector2(0.158, 0.28),
        new Vector2(0.168, 0.42),
        new Vector2(0.2, 0.55),
        new Vector2(0.214, 0.62),
        new Vector2(0.196, 0.68),
        new Vector2(0.13, 0.72),
        new Vector2(0.078, 0.745),
        new Vector2(0.072, 0.8),
        new Vector2(0.0, 0.81)
    ]);
    return curve.getSpacedPoints(72);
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

function numeralGeometry(char, capHeight) {
    const loader = new SVGLoader();
    const data = loader.parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${DIGITS[char].d}"/></svg>`);
    const shapes = data.paths.flatMap(path => path.toShapes(true));
    const geometry = new ExtrudeGeometry(shapes, { depth: 40, bevelEnabled: true, bevelThickness: 10, bevelSize: 8, bevelSegments: 2, curveSegments: 8 });
    const scale = capHeight / 669;
    geometry.scale(scale, scale, scale);
    geometry.computeBoundingBox();
    const box = geometry.boundingBox;
    geometry.translate(-(box.min.x + box.max.x) / 2, -(box.min.y + box.max.y) / 2, -box.min.z);
    return geometry;
}

function makeFigure(look, shadowMap, environment) {
    const group = new Group();
    const lean = new Group();
    group.add(lean);
    const body = new Mesh(new LatheGeometry(bodyProfile(), 72), new MeshStandardMaterial({ color: look.body, roughness: 0.38, metalness: 0.05 }));
    lean.add(body);
    const helmetY = 0.97;
    const helmet = new Mesh(new SphereGeometry(0.2, 72, 48), new MeshStandardMaterial({ color: look.helmet, roughness: 0.22, metalness: 0.1, envMap: environment, envMapIntensity: 0.5 }));
    helmet.scale.set(1, 1.06, 1);
    helmet.position.y = helmetY;
    lean.add(helmet);
    const visor = new Mesh(
        new SphereGeometry(0.203, 64, 12, Math.PI * 0.12, Math.PI * 0.76, Math.PI * 0.4, Math.PI * 0.17),
        new MeshStandardMaterial({ color: look.visor, roughness: 0.16, metalness: look.visorMetal, envMap: environment, envMapIntensity: 0.8 })
    );
    visor.scale.set(1, 1.06, 1);
    visor.position.y = helmetY;
    lean.add(visor);
    const medalMaterial = new MeshStandardMaterial({ color: MEDALS[0].clone(), roughness: 0.36, metalness: 0.55, emissive: MEDALS[0].clone(), emissiveIntensity: 0.1, envMap: environment, envMapIntensity: 0.5 });
    const medal = new Group();
    const disc = new Mesh(new CylinderGeometry(0.082, 0.082, 0.022, 64), medalMaterial);
    disc.rotation.x = Math.PI / 2;
    const rim = new Mesh(new TorusGeometry(0.082, 0.012, 16, 64), medalMaterial);
    medal.add(disc, rim);
    medal.position.set(0, 0.46, 0.2);
    medal.rotation.x = -0.32;
    lean.add(medal);
    const shadow = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: shadowMap, transparent: true, depthWrite: false, opacity: 0.75 }));
    shadow.rotation.x = -Math.PI / 2;
    shadow.renderOrder = 1;
    return { group, lean, medalMaterial, shadow };
}

function makeSteps(scene, shadowMap, environment) {
    const stepMaterial = new MeshStandardMaterial({ color: mix(PALETTE.ink, PALETTE.deep, 0.55), roughness: 0.46, metalness: 0.05 });
    const edgeMaterial = new MeshBasicMaterial({ color: PALETTE.amber });
    const numeralMaterial = new MeshStandardMaterial({ color: PALETTE.amber, roughness: 0.3, metalness: 0.35, emissive: PALETTE.amber, emissiveIntensity: 0.22, envMap: environment, envMapIntensity: 0.6 });
    const ground = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: shadowMap, transparent: true, depthWrite: false, opacity: 0.9 }));
    ground.rotation.x = -Math.PI / 2;
    ground.scale.set(GROUND.width, GROUND.depth, 1);
    ground.position.y = 0.001;
    scene.add(ground);
    SPOTS.forEach((spot, index) => {
        const box = new Mesh(new RoundedBoxGeometry(STEP.width, spot.h, STEP.depth, 4, 0.05), stepMaterial);
        box.position.set(spot.x, spot.h / 2, 0);
        scene.add(box);
        const edge = new Mesh(new RoundedBoxGeometry(STEP.width - 0.16, 0.014, 0.014, 2, 0.006), edgeMaterial);
        edge.position.set(spot.x, spot.h - 0.055, STEP.depth / 2 + 0.002);
        scene.add(edge);
        const numeral = new Mesh(numeralGeometry(String(index + 1), Math.min(0.2, spot.h * 0.42)), numeralMaterial);
        numeral.position.set(spot.x, (spot.h - 0.07) / 2, STEP.depth / 2 - 0.004);
        scene.add(numeral);
    });
}

function framingPoints() {
    const points = [];
    const top = SPOTS[0].h + LIFT + FIGURE.height + 0.02;
    SPOTS.forEach(spot => {
        for (const sx of [-1, 1]) {
            for (const sz of [-1, 1]) {
                points.push(new Vector3(spot.x + (sx * STEP.width) / 2, 0, (sz * STEP.depth) / 2));
                points.push(new Vector3(spot.x + (sx * STEP.width) / 2, spot.h, (sz * STEP.depth) / 2));
            }
            points.push(new Vector3(spot.x + sx * FIGURE.radius, top, 0));
        }
    });
    for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) points.push(new Vector3((sx * GROUND.width) / 2.6, 0, (sz * GROUND.depth) / 2.6));
    }
    const lowest = Math.min(...SPOTS.map(spot => spot.h)) + LIFT;
    for (const lane of [...LANES.front, ...LANES.back]) {
        for (const x of [SPOTS[1].x, SPOTS[2].x]) {
            for (const dz of [-FIGURE.radius, FIGURE.radius]) {
                points.push(new Vector3(x + Math.sign(x) * FIGURE.radius, lowest, lane + dz));
                points.push(new Vector3(x + Math.sign(x) * FIGURE.radius, top, lane + dz));
            }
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

export function createScene(section, { gsap }) {
    const stage = section.querySelector(".hx-podium-stage");
    const stick = section.querySelector(".hx-podium-stick");
    const head = section.querySelector(".hx-podium-head");
    const foot = section.querySelector(".hx-podium-foot");
    const support = probeWebGL();
    if (!support) return null;
    const { software } = support;
    let renderer;
    try {
        renderer = new WebGLRenderer({ antialias: !software, alpha: true, powerPreference: "high-performance" });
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
    stage.append(canvas);

    const scene = new Scene();
    const pmrem = new PMREMGenerator(renderer);
    const environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    scene.add(new HemisphereLight(PALETTE.tint, new Color("#020817"), 1.2));
    const key = new DirectionalLight(0xffffff, 2.2);
    key.position.set(3, 6, 6);
    scene.add(key);
    const rim = new DirectionalLight(new Color("#3d6ae0"), 3);
    rim.position.set(-5, 4, -5);
    scene.add(rim);
    const warm = new DirectionalLight(PALETTE.amber, 0.7);
    warm.position.set(1, 0.6, 6);
    scene.add(warm);

    const shadowMap = shadowTexture();
    makeSteps(scene, shadowMap, environment);

    const looks = [
        { body: PALETTE.cobalt, helmet: PALETTE.deep, visor: PALETTE.amber, visorMetal: 1 },
        { body: mix(PALETTE.cobalt, PALETTE.tint, 0.5), helmet: mix(PALETTE.cobalt, PALETTE.tint, 0.78), visor: PALETTE.ink, visorMetal: 0.2 },
        { body: mix(PALETTE.deep, PALETTE.tint, 0.3), helmet: mix(PALETTE.cobalt, PALETTE.tint, 0.55), visor: PALETTE.ink, visorMetal: 0.2 }
    ];
    const figures = looks.map(look => {
        const figure = makeFigure(look, shadowMap, environment);
        scene.add(figure.group, figure.shadow);
        return figure;
    });

    const camera = new PerspectiveCamera(28, 1, 0.1, 80);
    const aim = new Vector3(0, 1.0, 0.35);
    const direction = new Vector3();
    const points = framingPoints();
    const projected = new Vector3();

    const extents = (distance, width, height) => {
        camera.position.copy(aim).addScaledVector(direction, distance);
        camera.lookAt(aim);
        camera.updateMatrixWorld();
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

    let size = { width: 0, height: 0 };
    let frame = { top: 0, bottom: 0 };
    const fit = () => {
        const width = stage.clientWidth;
        const height = stage.clientHeight;
        if (!width || !height) return false;
        const stickBox = stick.getBoundingClientRect();
        const top = head.getBoundingClientRect().bottom - stickBox.top + TEXT_GAP;
        const bottom = foot.getBoundingClientRect().top - stickBox.top - 12;
        const sidePad = Math.max(12, width * 0.04);
        const room = { width: width - sidePad * 2, height: Math.max(80, Math.min(bottom - top, height * 0.68)) };
        camera.aspect = width / height;
        direction.set(0, camera.aspect < 0.8 ? 0.52 : 0.3, 1).normalize();
        camera.clearViewOffset();
        camera.updateProjectionMatrix();
        let near = 2;
        let far = 80;
        for (let i = 0; i < 40; i++) {
            const mid = (near + far) / 2;
            const box = extents(mid, width, height);
            if (box.maxX - box.minX <= room.width && box.maxY - box.minY <= room.height) far = mid;
            else near = mid;
        }
        const box = extents(far, width, height);
        const centre = top + Math.max(0, bottom - top - (box.maxY - box.minY)) * 0.5 + (box.maxY - box.minY) / 2;
        const shift = (box.minY + box.maxY) / 2 - centre;
        const rect = {
            x: Math.max(0, Math.floor(box.minX - CANVAS_PAD)),
            y: Math.max(0, Math.floor(box.minY - shift - CANVAS_PAD)),
        };
        rect.width = Math.min(width, Math.ceil(box.maxX + CANVAS_PAD)) - rect.x;
        rect.height = Math.min(height, Math.ceil(box.maxY - shift + CANVAS_PAD)) - rect.y;
        renderer.setSize(rect.width, rect.height, false);
        Object.assign(canvas.style, { left: `${rect.x}px`, top: `${rect.y}px`, width: `${rect.width}px`, height: `${rect.height}px` });
        camera.setViewOffset(width, height, rect.x, rect.y + shift, rect.width, rect.height);
        camera.updateProjectionMatrix();
        size = { width, height };
        frame = { top, bottom, contentTop: box.minY - shift, contentBottom: box.maxY - shift };
        stick.style.setProperty("--floor", `${Math.round(box.maxY - shift)}px`);
        section.dataset.frame = `${Math.round(frame.top)},${Math.round(frame.contentTop)},${Math.round(frame.contentBottom)},${Math.round(frame.bottom)}`;
        return true;
    };

    const fromColors = figures.map(figure => figure.medalMaterial.color.clone());
    const toColors = figures.map(() => MEDALS[0].clone());
    const pose = (positions, previous, landing) => {
        positions.forEach((p, i) => {
            const figure = figures[i];
            figure.group.position.set(p.x, p.y, p.z);
            const vx = previous ? (p.x - previous[i].x) * 60 : 0;
            const vz = previous ? (p.z - previous[i].z) * 60 : 0;
            figure.lean.rotation.z = Math.max(-0.12, Math.min(0.12, -vx * 0.045));
            figure.lean.rotation.x = Math.max(-0.1, Math.min(0.1, vz * 0.04));
            figure.medalMaterial.color.copy(fromColors[i]).lerp(toColors[i], landing[i]);
            figure.medalMaterial.emissive.copy(figure.medalMaterial.color);
            const surface = surfaceUnder(p.x, p.z);
            const above = Math.max(0, p.y - surface);
            const fade = Math.max(0, 1 - above / 0.9);
            figure.shadow.position.set(p.x, surface + 0.003, p.z);
            const spread = 0.82 + above * 0.5;
            figure.shadow.scale.set(spread, spread * 0.92, 1);
            figure.shadow.material.opacity = 0.7 * fade * fade;
        });
    };
    const aimMedals = (spots, instant) => {
        figures.forEach((figure, i) => {
            fromColors[i].copy(figure.medalMaterial.color);
            toColors[i].copy(MEDALS[spots[i]]);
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

    const resize = () => {
        if (fit()) render();
    };
    let lastWidth = 0;
    let lastHeight = 0;
    const observer = new ResizeObserver(() => {
        const width = stage.clientWidth;
        const height = stage.clientHeight;
        if (width === lastWidth && Math.abs(height - lastHeight) < 2) return;
        lastWidth = width;
        lastHeight = height;
        resize();
    });
    observer.observe(stage);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(resize);

    return { canvas, pose, aimMedals, render, resize, frame: () => frame, camera };
}
