import {
    ACESFilmicToneMapping,
    Box3,
    CanvasTexture,
    Color,
    DoubleSide,
    Fog,
    Group,
    HemisphereLight,
    Mesh,
    MeshBasicMaterial,
    PerspectiveCamera,
    PlaneGeometry,
    PMREMGenerator,
    Raycaster,
    Scene,
    SpotLight,
    SRGBColorSpace,
    Vector2,
    Vector3,
    WebGLRenderer
} from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";

const SHOWCASE_COLORS = [
    "#aebbc4", "#75c9ee", "#ff9f43", "#68747d", "#98a7b1",
    "#a5b8f3", "#c2cdd4", "#758690", "#bbb6ae", "#527fe5",
    "#ffc44c", "#a9def4", "#68c978", "#6677df", "#b7c4cc"
];

const BAY_X = 2.7;
const PARK_Z = -1.15;
const HOVER_PULL = 0.55;
const EXIT_Z = 15;
const EXIT_SECONDS = 1.7;
const FIT_WIDTH_WIDE = 12.4;
const FIT_WIDTH_NARROW = 7.6;
const LOOK_AT = new Vector3(0, 0.95, -0.6);

const CARS = [
    { id: "cruiser", file: "models/garage-cruiser.glb", x: -BAY_X, length: 4.3, turn: Math.PI, recolor: false },
    { id: "classified", file: "models/garage-classified.glb", x: BAY_X, length: 4.6, turn: 0, recolor: true }
];

function shadowTexture() {
    const size = 128;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const context = canvas.getContext("2d");
    const gradient = context.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    gradient.addColorStop(0, "rgba(2, 8, 23, 0.85)");
    gradient.addColorStop(0.55, "rgba(2, 8, 23, 0.45)");
    gradient.addColorStop(1, "rgba(2, 8, 23, 0)");
    context.fillStyle = gradient;
    context.fillRect(0, 0, size, size);
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    return texture;
}

function glowTexture() {
    const size = 128;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const context = canvas.getContext("2d");
    const gradient = context.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    gradient.addColorStop(0, "rgba(255, 159, 28, 0.55)");
    gradient.addColorStop(0.5, "rgba(255, 159, 28, 0.16)");
    gradient.addColorStop(1, "rgba(255, 159, 28, 0)");
    context.fillStyle = gradient;
    context.fillRect(0, 0, size, size);
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    return texture;
}

function fitCar(object, length) {
    const box = new Box3().setFromObject(object);
    const size = box.getSize(new Vector3());
    const longest = Math.max(size.x, size.z);
    if (size.x > size.z) object.rotation.y = Math.PI / 2;
    const scale = length / longest;
    object.scale.setScalar(scale);
    object.updateMatrixWorld(true);
    const fitted = new Box3().setFromObject(object);
    const center = fitted.getCenter(new Vector3());
    object.position.x -= center.x;
    object.position.z -= center.z;
    object.position.y -= fitted.min.y;
    return fitted.getSize(new Vector3());
}

function applyShowcasePalette(object, parser) {
    const order = parser.json.materials.map(material => material.name);
    object.traverse(node => {
        if (!node.isMesh) return;
        const material = node.material;
        const index = order.indexOf(material.name);
        material.color = new Color(SHOWCASE_COLORS[index] || "#b9c5cd");
        material.metalness = 0.03;
        material.roughness = 0.78;
        material.side = DoubleSide;
        material.transparent = false;
        material.opacity = 1;
    });
}

function spring(state, target, stiffness, damping, dt) {
    const force = (target - state.value) * stiffness - state.velocity * damping;
    state.velocity += force * dt;
    state.value += state.velocity * dt;
    return Math.abs(target - state.value) > 0.0005 || Math.abs(state.velocity) > 0.0005;
}

export async function createGarage(canvas, options = {}) {
    const reduced = Boolean(options.reducedMotion);
    const narrowQuery = window.matchMedia("(max-width: 720px)");
    const renderer = new WebGLRenderer({
        canvas,
        antialias: window.devicePixelRatio < 2,
        alpha: false,
        powerPreference: "high-performance"
    });
    renderer.outputColorSpace = SRGBColorSpace;
    renderer.toneMapping = ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setClearColor("#020817");

    const scene = new Scene();
    scene.background = new Color("#020817");
    scene.fog = new Fog("#020817", 13, 30);
    const pmrem = new PMREMGenerator(renderer);
    const environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = environment;
    scene.environmentIntensity = 0.32;
    pmrem.dispose();

    scene.add(new HemisphereLight("#b9c9f2", "#06143f", 0.55));
    CARS.forEach(car => {
        const lamp = new SpotLight("#dfe7ff", 38, 11, 0.62, 0.75, 1.6);
        lamp.position.set(car.x, 4.1, -0.2);
        lamp.target.position.set(car.x, 0, PARK_Z + 0.6);
        scene.add(lamp, lamp.target);
    });

    const camera = new PerspectiveCamera(32, 1, 0.1, 60);
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);

    const shadow = shadowTexture();
    const glow = glowTexture();
    const [bay, ...carScenes] = await Promise.all([
        loader.loadAsync("models/garage-bay.glb"),
        ...CARS.map(car => loader.loadAsync(car.file))
    ]);
    bay.scene.traverse(node => {
        if (node.isMesh) node.material.side = DoubleSide;
    });
    bay.scene.rotation.y = Math.PI;
    scene.add(bay.scene);

    const raycaster = new Raycaster();
    const pointer = new Vector2();
    const cars = CARS.map((car, index) => {
        const gltf = carScenes[index];
        const model = gltf.scene;
        if (car.recolor) applyShowcasePalette(model, gltf.parser);
        const size = fitCar(model, car.length);
        const body = new Group();
        body.rotation.y = car.turn;
        body.add(model);
        const rig = new Group();
        rig.name = car.id;
        rig.add(body);
        const shade = new Mesh(
            new PlaneGeometry(size.x * 1.5, size.z * 1.25),
            new MeshBasicMaterial({ map: shadow, transparent: true, depthWrite: false })
        );
        shade.rotation.x = -Math.PI / 2;
        shade.position.y = 0.012;
        rig.add(shade);
        const halo = new Mesh(
            new PlaneGeometry(size.x * 2.2, size.z * 1.5),
            new MeshBasicMaterial({ map: glow, transparent: true, depthWrite: false, opacity: 0 })
        );
        halo.rotation.x = -Math.PI / 2;
        halo.position.y = 0.008;
        rig.add(halo);
        const hit = new Mesh(
            new PlaneGeometry(1, 1),
            new MeshBasicMaterial({ visible: false })
        );
        hit.scale.set(size.x * 1.05, size.y * 1.1, 1);
        hit.position.set(0, size.y * 0.55, size.z / 2);
        rig.add(hit);
        rig.position.set(car.x, 0, PARK_Z);
        scene.add(rig);
        return {
            id: car.id,
            rig,
            halo,
            hit,
            size,
            pull: { value: 0, velocity: 0 },
            glow: { value: 0, velocity: 0 },
            exit: null
        };
    });

    const view = { width: 1, height: 1, aspect: 1, sway: { value: 0, velocity: 0 }, swayTarget: 0, dip: 0, scroll: 0 };
    let hovered = null;
    let raf = 0;
    let last = 0;
    let visible = true;
    let lost = false;

    function frameCamera() {
        const narrow = narrowQuery.matches || view.aspect < 0.9;
        const fitWidth = narrow ? FIT_WIDTH_NARROW : FIT_WIDTH_WIDE;
        const vertical = (camera.fov * Math.PI) / 180;
        const horizontal = 2 * Math.atan(Math.tan(vertical / 2) * view.aspect);
        const distance = Math.max(8.5, fitWidth / 2 / Math.tan(horizontal / 2) + 3.5);
        const height = 1.75 + distance * 0.06 - view.dip * 0.6 + view.scroll * 0.35;
        camera.position.set(view.sway.value * 0.35, height, distance - 3.5 + 2.2);
        camera.lookAt(LOOK_AT.x + view.sway.value * 0.12, LOOK_AT.y - view.dip * 0.35, LOOK_AT.z);
    }

    function resize() {
        const rect = canvas.getBoundingClientRect();
        view.width = Math.max(1, Math.round(rect.width));
        view.height = Math.max(1, Math.round(rect.height));
        view.aspect = view.width / view.height;
        const cap = narrowQuery.matches ? 1.5 : 2;
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cap));
        renderer.setSize(view.width, view.height, false);
        camera.aspect = view.aspect;
        camera.updateProjectionMatrix();
        frameCamera();
        requestRender();
    }

    function anchors() {
        return cars.map(car => {
            const point = new Vector3(0, car.size.y + 0.35, car.size.z * 0.2);
            car.rig.localToWorld(point);
            point.project(camera);
            return {
                id: car.id,
                x: (point.x + 1) / 2,
                y: (1 - point.y) / 2,
                gone: Boolean(car.exit)
            };
        });
    }

    function step(now) {
        raf = 0;
        if (lost) return;
        const dt = Math.min(0.05, last ? (now - last) / 1000 : 1 / 60);
        last = now;
        let moving = false;

        cars.forEach(car => {
            const active = hovered === car.id && !car.exit;
            if (car.exit) {
                car.exit.time += dt;
                const t = Math.min(1, car.exit.time / car.exit.duration);
                const eased = t * t * (1.6 - 0.6 * t);
                car.rig.position.z = car.exit.from + (EXIT_Z - car.exit.from) * eased;
                if (t < 1) moving = true;
                else if (!car.exit.done) {
                    car.exit.done = true;
                    car.exit.resolve();
                }
            } else {
                const pullTarget = active ? HOVER_PULL : 0;
                if (reduced) {
                    car.pull.value = 0;
                    car.pull.velocity = 0;
                } else if (spring(car.pull, pullTarget, 170, 22, dt)) moving = true;
                car.rig.position.z = PARK_Z + car.pull.value;
            }
            if (spring(car.glow, active || car.exit ? 1 : 0, 120, 20, dt)) moving = true;
            car.halo.material.opacity = Math.max(0, Math.min(1, car.glow.value));
        });

        if (!reduced && spring(view.sway, view.swayTarget, 40, 12, dt)) moving = true;
        frameCamera();
        renderer.render(scene, camera);
        if (options.onFrame) options.onFrame(anchors());
        if (moving && visible) raf = requestAnimationFrame(step);
        else last = 0;
    }

    function requestRender() {
        if (!raf && visible && !lost) raf = requestAnimationFrame(step);
    }

    function pick(clientX, clientY) {
        const rect = canvas.getBoundingClientRect();
        pointer.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(cars.filter(car => !car.exit).map(car => car.hit), false);
        return hits.length ? hits[0].object.parent.name : null;
    }

    function setHover(id) {
        if (hovered === id) return;
        hovered = id;
        requestRender();
    }

    function setSway(amount) {
        view.swayTarget = Math.max(-1, Math.min(1, amount));
        requestRender();
    }

    function setScroll(amount) {
        if (reduced) return;
        view.scroll = amount;
        requestRender();
    }

    function drive(id) {
        const car = cars.find(item => item.id === id);
        if (!car || car.exit) return Promise.resolve();
        hovered = null;
        return new Promise(resolve => {
            car.exit = {
                from: car.rig.position.z,
                time: 0,
                duration: reduced ? 0.001 : EXIT_SECONDS,
                done: false,
                resolve
            };
            requestRender();
        });
    }

    function reset() {
        cars.forEach(car => {
            if (car.exit && !car.exit.done) car.exit.resolve();
            car.exit = null;
            car.pull.value = 0;
            car.pull.velocity = 0;
            car.rig.position.z = PARK_Z;
        });
        hovered = null;
        requestRender();
    }

    function setVisible(value) {
        visible = value;
        if (visible) requestRender();
    }

    canvas.addEventListener("webglcontextlost", event => {
        event.preventDefault();
        lost = true;
        if (options.onLost) options.onLost();
    });

    canvas.addEventListener("webglcontextrestored", () => {
        lost = false;
        resize();
    });

    narrowQuery.addEventListener("change", resize);
    resize();

    return { anchors, drive, pick, reset, resize, setHover, setScroll, setSway, setVisible, renderer };
}
