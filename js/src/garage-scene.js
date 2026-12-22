import {
    ACESFilmicToneMapping,
    AdditiveBlending,
    Box3,
    CanvasTexture,
    Color,
    DirectionalLight,
    DoubleSide,
    Fog,
    Group,
    HemisphereLight,
    Matrix4,
    Mesh,
    MeshBasicMaterial,
    MeshPhysicalMaterial,
    MeshStandardMaterial,
    PerspectiveCamera,
    PlaneGeometry,
    PMREMGenerator,
    Scene,
    ShaderMaterial,
    SpotLight,
    SRGBColorSpace,
    UniformsUtils,
    Vector2,
    Vector3,
    Vector4,
    WebGLRenderer,
    WebGLRenderTarget
} from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";

const SHOWCASE_COLORS = [
    "#aebbc4", "#75c9ee", "#ff9f43", "#68747d", "#98a7b1",
    "#a5b8f3", "#c2cdd4", "#758690", "#bbb6ae", "#527fe5",
    "#ffc44c", "#a9def4", "#68c978", "#6677df", "#b7c4cc"
];

const CLASSIFIED_COLORS = [
    "#1c2026", "#5d7f96", "#b8763a", "#6b737b", "#2a2f36",
    "#6f7aa0", "#7d858c", "#575f67", "#8a847c", "#3f5a8a",
    "#a8873f", "#6c90a3", "#2c52b0", "#3c4675", "#7f888f"
];

const NIGHT = "#020817";
const TINT = "#eaf0fc";
const AMBER = "#ff9f1c";
const FLOOR = "#0a1846";
const BAY_X = 2.7;
const PARK_Z = -1.0;
const HOVER_PULL = 0.6;
const EXIT_DISTANCE = 16;
const EXIT_SECONDS = 1.2;
const RETURN_SECONDS = 1.1;
const EXIT_STEP = 0.25;
const SETTLE_DELAY = 0.6;
const SETTLE_SECONDS = 1.6;

const CARS = [
    { id: "cruiser", file: "models/garage-cruiser.glb", side: -1, length: 4.3, turn: 0, aim: 1, key: 70, recolor: true, palette: SHOWCASE_COLORS, ghost: "#0f3fb5" },
    { id: "classified", file: "models/garage-classified.glb", side: 1, length: 5.0, turn: 0, aim: 0, key: 48, recolor: true, palette: CLASSIFIED_COLORS, ghost: "#8796a8" }
];

const FRAMES = {
    wide: { fov: 27, width: 12.2, height: 1.6, lookY: 1.0, lookZ: -2.2, spread: BAY_X, yaw: 0.24, poster: 1600 / 680 },
    narrow: { fov: 36, width: 7.3, height: 1.45, lookY: 0.95, lookZ: -2.6, spread: 1.7, yaw: 0.1, poster: 390 / 440 }
};

const FLOOR_VERTEX = `
uniform mat4 textureMatrix;
varying vec4 vReflect;
varying vec3 vWorld;
void main() {
    vReflect = textureMatrix * vec4(position, 1.0);
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
}`;

const FLOOR_FRAGMENT = `
uniform vec3 color;
uniform sampler2D tDiffuse;
uniform vec2 texel;
uniform float reflectivity;
uniform vec4 pools[2];
uniform vec3 poolColor;
uniform vec3 fogTint;
uniform vec2 fogRange;
uniform vec4 ghosts[2];
uniform vec3 ghostColors[2];
varying vec4 vReflect;
varying vec3 vWorld;

float hash(vec2 p) {
    return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}

float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}

float band(float value, float center, float halfWidth) {
    return 1.0 - smoothstep(halfWidth * 0.6, halfWidth, abs(value - center));
}

void main() {
    vec2 p = vWorld.xz;
    float mottle = noise(p * 1.7) * 0.6 + noise(p * 6.3) * 0.4;
    vec3 base = color * (0.82 + 0.36 * mottle);

    float pool = 0.0;
    for (int i = 0; i < 2; i++) {
        vec2 d = (p - pools[i].xy) / pools[i].zw;
        pool += exp(-dot(d, d) * 1.6);
    }

    float room = smoothstep(7.8, 3.2, abs(p.x)) * smoothstep(7.0, 1.5, p.y) * (0.55 + 0.45 * smoothstep(-4.1, -2.6, p.y));

    vec2 slab = abs(fract(p / vec2(3.0, 3.2) + 0.5) - 0.5) * vec2(3.0, 3.2);
    float joint = 1.0 - smoothstep(0.004, 0.016, min(slab.x, slab.y));

    float tape = 0.0;
    float laneZ = smoothstep(-4.0, -3.9, p.y) * (1.0 - smoothstep(1.4, 1.6, p.y));
    for (int side = -1; side <= 1; side += 2) {
        float bay = float(side) * ${BAY_X.toFixed(2)};
        tape += band(p.x, bay - 2.45, 0.035) * laneZ;
        tape += band(p.x, bay + 2.45, 0.035) * laneZ;
        tape += band(p.y, -3.15, 0.07) * band(p.x, bay, 0.7);
    }
    tape *= 0.55 + 0.45 * smoothstep(0.25, 0.6, noise(p * 9.0));

    vec3 col = base * (0.35 + 0.65 * room);
    col += poolColor * pool * 0.085;
    col *= 1.0 - joint * 0.45;
    col = mix(col, vec3(1.0, 0.34, 0.012) * (0.22 + pool * 0.25), clamp(tape, 0.0, 1.0) * 0.8);

    vec3 view = normalize(cameraPosition - vWorld);
    float fresnel = 0.035 + 0.965 * pow(1.0 - clamp(view.y, 0.0, 1.0), 5.0);
    float gloss = (0.55 + 0.45 * mottle) * (1.0 - joint * 0.6) * (1.0 - clamp(tape, 0.0, 1.0) * 0.7);

#ifdef USE_REFLECTION
    vec3 reflection = vec3(0.0);
    vec2 uv = vReflect.xy / vReflect.w;
    float total = 0.0;
    for (int i = -3; i <= 3; i++) {
        float w = exp(-float(i * i) * 0.18);
        vec2 offset = vec2(float(i) * 0.5, float(i) * 1.1) * texel;
        reflection += texture2D(tDiffuse, uv + offset).rgb * w;
        reflection += texture2D(tDiffuse, uv + vec2(-offset.x, offset.y)).rgb * w;
        total += w * 2.0;
    }
    reflection /= total;
    col += reflection * reflectivity * (0.35 + 0.65 * fresnel) * gloss;
#else
    for (int i = 0; i < 2; i++) {
        vec4 g = ghosts[i];
        float ahead = p.y - g.y;
        float spread = smoothstep(g.z + 0.1, g.z * 0.55, abs(p.x - g.x));
        float fade = smoothstep(-0.2, 0.3, ahead) * exp(-max(ahead, 0.0) * 0.6);
        col += ghostColors[i] * spread * fade * g.w * (0.4 + 0.6 * fresnel) * gloss;
    }
#endif

    float depth = length(cameraPosition - vWorld);
    col = mix(col, fogTint, smoothstep(fogRange.x, fogRange.y, depth));
    col += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
}`;

function floorShader() {
    return {
        name: "GarageFloor",
        uniforms: {
            color: { value: new Color(FLOOR) },
            tDiffuse: { value: null },
            textureMatrix: { value: new Matrix4() },
            texel: { value: new Vector2(1 / 512, 1 / 512) },
            reflectivity: { value: 0.4 },
            pools: { value: CARS.map(car => new Vector4(car.side * BAY_X, PARK_Z + 0.15, 2.3, 3.1)) },
            poolColor: { value: new Color(TINT) },
            fogTint: { value: new Color(NIGHT) },
            fogRange: { value: new Vector2(13, 30) },
            ghosts: { value: CARS.map(() => new Vector4(0, PARK_Z, 0.9, 0)) },
            ghostColors: { value: CARS.map(car => new Color(car.ghost)) }
        },
        vertexShader: FLOOR_VERTEX,
        fragmentShader: FLOOR_FRAGMENT
    };
}

function softTexture(draw, size = 256) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    draw(canvas.getContext("2d"), size);
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    return texture;
}

function contactTexture(inset, blur, alpha) {
    return softTexture((context, size) => {
        const shift = size * 4;
        context.shadowColor = `rgba(2, 8, 23, ${alpha})`;
        context.shadowBlur = blur;
        context.shadowOffsetX = shift;
        context.fillStyle = NIGHT;
        const radius = size * 0.14;
        const x = size * inset - shift;
        const y = size * inset;
        const w = size * (1 - inset * 2);
        const h = size * (1 - inset * 2);
        context.beginPath();
        context.moveTo(x + radius, y);
        context.arcTo(x + w, y, x + w, y + h, radius);
        context.arcTo(x + w, y + h, x, y + h, radius);
        context.arcTo(x, y + h, x, y, radius);
        context.arcTo(x, y, x + w, y, radius);
        context.closePath();
        context.fill();
    });
}

function glowTexture(rgb, alpha) {
    return softTexture((context, size) => {
        const gradient = context.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
        gradient.addColorStop(0, `rgba(${rgb}, ${alpha})`);
        gradient.addColorStop(0.45, `rgba(${rgb}, ${alpha * 0.3})`);
        gradient.addColorStop(1, `rgba(${rgb}, 0)`);
        context.fillStyle = gradient;
        context.fillRect(0, 0, size, size);
    }, 128);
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

const SHELL_FINISH = {
    shell: { roughness: 0.3, metalness: 0.75, envMapIntensity: 0.45, clearcoat: 0.8, clearcoatRoughness: 0.12 },
    wheel: { roughness: 0.82, metalness: 0, envMapIntensity: 0.08, clearcoat: 0, clearcoatRoughness: 1 },
    trim: { roughness: 0.48, metalness: 0.3, envMapIntensity: 0.3, clearcoat: 0.35, clearcoatRoughness: 0.3 }
};
const SHELL_PARTS = { 0: "shell", 1: "wheel", 11: "wheel" };

function applyShowcasePalette(object, parser, environment, palette) {
    const order = parser.json.materials.map(material => material.name);
    const made = new Map();
    object.traverse(node => {
        if (!node.isMesh) return;
        const name = node.material.name;
        if (!made.has(name)) {
            const index = order.indexOf(name);
            made.set(name, new MeshPhysicalMaterial({
                name,
                color: new Color(palette[index] || "#b9c5cd"),
                envMap: environment,
                side: DoubleSide,
                ...SHELL_FINISH[SHELL_PARTS[index] || "trim"]
            }));
        }
        node.material = made.get(name);
    });
}

function dressMaterials(object, environment, finish) {
    const swaps = new Map();
    object.traverse(node => {
        if (!node.isMesh) return;
        const material = node.material;
        const name = material.name;
        if (!swaps.has(name)) {
            let next = material;
            if (name === "lamp") next = new MeshBasicMaterial({ color: TINT, toneMapped: false });
            else if (name === "ceiling") next = new MeshBasicMaterial({ color: NIGHT });
            else if (name === "amber" && finish === "bay") next = new MeshBasicMaterial({ color: new Color(AMBER).multiplyScalar(0.85), toneMapped: false });
            else if (name === "glass") {
                next = new MeshStandardMaterial({
                    color: "#9fb4ea",
                    roughness: 0.05,
                    metalness: 0,
                    transparent: true,
                    opacity: 0.16,
                    depthWrite: false,
                    envMap: environment,
                    envMapIntensity: 1.4,
                    side: DoubleSide
                });
            } else {
                material.envMap = environment;
                material.envMapIntensity = finish === "car" ? 0.9 : name === "shutter" || name === "steel" ? 0.22 : 0.04;
                if (finish === "car") material.side = DoubleSide;
            }
            swaps.set(name, next);
        }
        node.material = swaps.get(name);
    });
}

function exitCurve(t) {
    return t < 0.4 ? 1.5625 * t * t : 0.25 + 1.25 * (t - 0.4);
}

function exitTime(progress) {
    return progress < 0.25 ? Math.sqrt(progress / 1.5625) : 0.4 + (progress - 0.25) / 1.25;
}

function smootherstep(t) {
    return t * t * t * (t * (t * 6 - 15) + 10);
}

function mix(from, to, amount) {
    return from + (to - from) * amount;
}

function easeOutCubic(t) {
    return 1 - Math.pow(1 - t, 3);
}

function spring(state, target, stiffness, damping, dt) {
    const steps = Math.max(1, Math.ceil(dt * 120));
    const h = dt / steps;
    for (let index = 0; index < steps; index += 1) {
        const force = (target - state.value) * stiffness - state.velocity * damping;
        state.velocity += force * h;
        state.value += state.velocity * h;
    }
    return Math.abs(target - state.value) > 0.0005 || Math.abs(state.velocity) > 0.0005;
}

const breathe = () => new Promise(resolve => setTimeout(resolve, 0));

async function precompile(renderer, scene, camera, target = null) {
    if (!renderer.extensions.has("KHR_parallel_shader_compile")) return;
    const previous = renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    let compiling;
    try {
        compiling = renderer.compileAsync(scene, camera);
    } finally {
        renderer.setRenderTarget(previous);
    }
    await compiling;
}

function drained(gl) {
    if (typeof gl.fenceSync !== "function") return breathe();
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    if (!sync) return breathe();
    return new Promise(resolve => {
        const started = performance.now();
        (function poll() {
            const status = gl.isContextLost() ? gl.WAIT_FAILED : gl.clientWaitSync(sync, 0, 0);
            if (status === gl.TIMEOUT_EXPIRED && performance.now() - started < 3000) {
                setTimeout(poll, 4);
                return;
            }
            gl.deleteSync(sync);
            resolve();
        })();
    });
}

export async function createGarage(canvas, options = {}) {
    const reduced = Boolean(options.reducedMotion);
    const narrowQuery = window.matchMedia("(max-width: 720px)");
    const renderer = new WebGLRenderer({
        canvas,
        antialias: window.devicePixelRatio < 2,
        alpha: false,
        powerPreference: "default"
    });
    renderer.outputColorSpace = SRGBColorSpace;
    renderer.toneMapping = ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    renderer.setClearColor(NIGHT);
    await breathe();

    const scene = new Scene();
    scene.background = new Color(NIGHT);
    scene.fog = new Fog(NIGHT, 13, 30);
    const room = new RoomEnvironment();
    const probe = new WebGLRenderTarget(1, 1);
    await precompile(renderer, room, new PerspectiveCamera(), probe);
    probe.dispose();
    const pmrem = new PMREMGenerator(renderer);
    const environment = pmrem.fromScene(room, 0.04).texture;
    pmrem.dispose();
    await drained(renderer.getContext());

    scene.add(new HemisphereLight("#9fb4ea", NIGHT, 0.35));
    const rim = new DirectionalLight("#8fa6e6", 1.1);
    rim.position.set(0, 5, -7);
    scene.add(rim);
    const fill = new DirectionalLight("#c9d6f6", 0.22);
    fill.position.set(0, 2.5, 9);
    scene.add(fill);
    const keys = CARS.map(car => {
        const key = new SpotLight(TINT, car.key, 0, 0.62, 0.85, 2);
        const wash = new SpotLight("#9fb4ea", 9, 0, 0.75, 1, 2);
        wash.position.set(car.side * BAY_X, 4.4, -2.3);
        wash.target.position.set(car.side * BAY_X, 0.6, -4.0);
        scene.add(key, key.target, wash, wash.target);
        return key;
    });

    const camera = new PerspectiveCamera(30, 1, 0.1, 80);
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);

    const [bay, ...carScenes] = await Promise.all([
        loader.loadAsync("models/garage-bay.glb"),
        ...CARS.map(car => loader.loadAsync(car.file))
    ]);
    await breathe();
    dressMaterials(bay.scene, environment, "bay");
    scene.add(bay.scene);
    await breathe();

    const floorGeometry = new PlaneGeometry(40, 40);
    const plain = floorShader();
    const plainFloor = new Mesh(floorGeometry, new ShaderMaterial({
        name: plain.name,
        uniforms: UniformsUtils.clone(plain.uniforms),
        vertexShader: plain.vertexShader,
        fragmentShader: plain.fragmentShader
    }));
    plainFloor.rotation.x = -Math.PI / 2;
    scene.add(plainFloor);
    let mirrorFloor = null;

    function mirror() {
        if (mirrorFloor) return mirrorFloor;
        mirrorFloor = new Reflector(floorGeometry, {
            shader: floorShader(),
            color: FLOOR,
            textureWidth: 512,
            textureHeight: 512,
            clipBias: 0.002,
            multisample: 0
        });
        mirrorFloor.material.defines = { USE_REFLECTION: "" };
        const reflect = mirrorFloor.onBeforeRender;
        mirrorFloor.onBeforeRender = function (...args) {
            if (!reflectDirty) return;
            reflectDirty = false;
            reflect.apply(this, args);
        };
        mirrorFloor.material.needsUpdate = true;
        mirrorFloor.rotation.x = -Math.PI / 2;
        scene.add(mirrorFloor);
        return mirrorFloor;
    }

    const contactNear = contactTexture(0.16, 22, 0.95);
    const contactFar = contactTexture(0.08, 60, 0.7);
    const glow = glowTexture("255, 159, 28", 0.5);
    await breathe();
    const cars = [];
    for (const [index, car] of CARS.entries()) {
        cars.push(buildCar(car, index));
        await breathe();
    }

    function buildCar(car, index) {
        const gltf = carScenes[index];
        const model = gltf.scene;
        if (car.recolor) applyShowcasePalette(model, gltf.parser, environment, car.palette);
        else dressMaterials(model, environment, "car");
        fitCar(model, car.length);
        const body = new Group();
        body.rotation.y = car.turn;
        body.add(model);
        body.updateMatrixWorld(true);
        const size = new Box3().setFromObject(body).getSize(new Vector3());
        const rig = new Group();
        rig.name = car.id;
        rig.add(body);
        const blobs = [
            [contactFar, size.x * 1.9, size.z * 1.45, 0.006, 0.85],
            [contactNear, size.x * 1.25, size.z * 1.12, 0.009, 1]
        ];
        blobs.forEach(([map, width, depth, lift, opacity]) => {
            const blob = new Mesh(
                new PlaneGeometry(width, depth),
                new MeshBasicMaterial({ map, transparent: true, depthWrite: false, opacity })
            );
            blob.rotation.x = -Math.PI / 2;
            blob.position.y = lift;
            blob.renderOrder = 1;
            rig.add(blob);
        });
        const halo = new Mesh(
            new PlaneGeometry(size.x * 2.6, size.z * 1.5),
            new MeshBasicMaterial({ map: glow, transparent: true, depthWrite: false, opacity: 0, blending: AdditiveBlending })
        );
        halo.rotation.x = -Math.PI / 2;
        halo.position.y = 0.004;
        halo.renderOrder = 1;
        rig.add(halo);
        const hx = size.x * 0.53;
        const hz = size.z * 0.51;
        const hy = size.y * 1.05;
        const corners = [];
        for (const x of [-hx, hx]) for (const y of [0, hy]) for (const z of [-hz, hz]) corners.push(new Vector3(x, y, z));
        scene.add(rig);
        return {
            id: car.id,
            home: { side: car.side, aim: car.aim, x: car.side * BAY_X, yaw: 0 },
            rig,
            halo,
            corners,
            screen: null,
            size,
            pull: { value: 0, velocity: 0 },
            glow: { value: 0, velocity: 0 },
            exit: null
        };
    }

    const view = { width: 1, height: 1, aspect: 1, sway: { value: 0, velocity: 0 }, swayTarget: 0, follow: { value: 0, velocity: 0 }, scroll: 0, narrow: false };
    let reflectDirty = true;
    let hovered = null;
    let raf = 0;
    let last = 0;
    let visible = true;
    let lost = false;
    let warmed = false;
    let settling = reduced ? Infinity : 0;

    function frameCamera() {
        const frame = view.narrow ? FRAMES.narrow : FRAMES.wide;
        const settled = smootherstep(Math.min(1, Math.max(0, (settling - SETTLE_DELAY) / SETTLE_SECONDS)));
        const tangent = Math.tan((frame.fov * Math.PI) / 360);
        const reach = aspect => Math.min(19, frame.width / 2 / (tangent * aspect));
        const distance = mix(reach(frame.poster), reach(view.aspect), settled);
        const fov = (Math.atan(mix(tangent * Math.min(1, frame.poster / view.aspect), tangent, settled)) * 360) / Math.PI;
        if (camera.fov !== fov) {
            camera.fov = fov;
            camera.updateProjectionMatrix();
        }
        const sway = view.sway.value * settled;
        const scroll = view.scroll * settled;
        const follow = view.follow.value;
        camera.position.set(sway * 0.45 + follow * 0.3, frame.height + scroll * 0.4, PARK_Z + distance);
        camera.lookAt(sway * 0.15 + follow * 0.9, frame.lookY + scroll * 0.15, frame.lookZ);
    }

    function layout() {
        const frame = view.narrow ? FRAMES.narrow : FRAMES.wide;
        cars.forEach((car, index) => {
            car.home.x = car.home.side * frame.spread;
            car.home.yaw = car.home.side * frame.yaw * car.home.aim;
            if (!car.exit) place(car, car.pull.value, 0);
            keys[index].position.set(car.home.x, 3.7, PARK_Z + 0.9);
            keys[index].target.position.set(car.home.x, 0, PARK_Z - 0.2);
            keys[index].target.updateMatrixWorld();
            [plainFloor, mirrorFloor].forEach(floor => {
                if (floor) floor.material.uniforms.pools.value[index].x = car.home.x;
            });
        });
    }

    function useFloor() {
        const reflective = !view.narrow;
        plainFloor.visible = !reflective;
        if (reflective) mirror().visible = true;
        else if (mirrorFloor) mirrorFloor.visible = false;
        if (mirrorFloor && reflective) {
            const ratio = renderer.getPixelRatio();
            const width = Math.max(256, Math.round(view.width * ratio * 0.35));
            const height = Math.max(256, Math.round(view.height * ratio * 0.35));
            mirrorFloor.getRenderTarget().setSize(width, height);
            mirrorFloor.material.uniforms.texel.value.set(1 / width, 1 / height);
        }
    }

    function resize() {
        const rect = canvas.getBoundingClientRect();
        view.width = Math.max(1, Math.round(rect.width));
        view.height = Math.max(1, Math.round(rect.height));
        view.aspect = view.width / view.height;
        view.narrow = narrowQuery.matches || view.aspect < 0.9;
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
        reflectDirty = true;
        renderer.setSize(view.width, view.height, false);
        camera.aspect = view.aspect;
        camera.updateProjectionMatrix();
        useFloor();
        layout();
        frameCamera();
        requestRender();
    }

    const labelPoint = new Vector3();
    function anchors() {
        return cars.map(car => {
            const reach = car.size.z / 2 + 0.55;
            labelPoint.set(car.home.x + Math.sin(car.home.yaw) * reach, 0, PARK_Z + Math.cos(car.home.yaw) * reach);
            labelPoint.project(camera);
            return {
                id: car.id,
                x: (labelPoint.x + 1) / 2,
                y: (1 - labelPoint.y) / 2,
                gone: Boolean(car.exit)
            };
        });
    }

    function place(car, distance, turn) {
        car.rig.rotation.y = car.home.yaw + turn;
        car.rig.position.x = car.home.x + Math.sin(car.home.yaw) * distance;
        car.rig.position.z = PARK_Z + Math.cos(car.home.yaw) * distance;
        car.rig.updateMatrixWorld();
    }

    const ghostPoint = new Vector3();
    function trackGhosts() {
        const ghosts = plainFloor.material.uniforms.ghosts.value;
        cars.forEach((car, index) => {
            ghostPoint.set(0, 0, car.size.z / 2 - 0.2);
            car.rig.localToWorld(ghostPoint);
            ghosts[index].set(ghostPoint.x, ghostPoint.z, car.size.x * 0.5, car.exit ? 0 : 0.3);
        });
    }

    function placeExit(car, exit) {
        const side = car.home.side;
        const eased = exit.progress;
        place(car, exit.from + (EXIT_DISTANCE - exit.from) * eased, side * 0.32 * eased);
        car.rig.position.x += side * 1.6 * eased * eased;
        car.rig.updateMatrixWorld();
    }

    function step(now) {
        raf = 0;
        if (lost) return;
        const raw = last ? (now - last) / 1000 : 1 / 60;
        const dt = Math.min(0.25, raw);
        last = now;
        let moving = false;
        let follow = 0;

        cars.forEach(car => {
            const active = hovered === car.id && !car.exit;
            if (car.exit) {
                const exit = car.exit;
                exit.time += Math.min(EXIT_STEP, raw);
                const t = Math.min(1, exit.time / exit.duration);
                exit.progress = exit.back ? exit.start * (1 - easeOutCubic(t)) : exitCurve(t);
                placeExit(car, exit);
                if (!exit.back) follow += car.home.side * Math.min(1, exit.progress * 1.6);
                if (!exit.back && !exit.cleared && exit.progress >= exit.clear) {
                    exit.cleared = true;
                    if (exit.onClear) exit.onClear();
                }
                moving = true;
                if (t >= 1) {
                    if (exit.back) {
                        car.exit = null;
                        car.pull.value = exit.from;
                        car.pull.velocity = 0;
                        place(car, exit.from, 0);
                        exit.resolve();
                    } else if (!exit.done) {
                        exit.done = true;
                        exit.resolve();
                    }
                }
            } else {
                const pullTarget = active ? HOVER_PULL : 0;
                if (reduced) {
                    car.pull.value = 0;
                    car.pull.velocity = 0;
                } else if (spring(car.pull, pullTarget, 170, 24, dt)) moving = true;
                place(car, car.pull.value, 0);
            }
            if (spring(car.glow, active || car.exit ? 1 : 0, 120, 20, dt)) moving = true;
            car.halo.material.opacity = Math.max(0, Math.min(1, car.glow.value)) * 0.7;
        });

        if (!reduced && spring(view.sway, view.swayTarget, 40, 12, dt)) moving = true;
        if (!reduced && spring(view.follow, follow * 0.5, 30, 11, dt)) moving = true;
        if (warmed && settling < SETTLE_DELAY + SETTLE_SECONDS) {
            settling += dt;
            moving = true;
        }
        if (moving) reflectDirty = true;
        frameCamera();
        if (plainFloor.visible) trackGhosts();
        renderer.render(scene, camera);
        measureScreen();
        if (options.onFrame) options.onFrame(anchors());
        if (moving && visible) raf = requestAnimationFrame(step);
        else last = 0;
    }

    function requestRender() {
        if (!raf && warmed && visible && !lost) raf = requestAnimationFrame(step);
    }

    async function warm() {
        if (document.hidden) return;
        const gl = renderer.getContext();
        const programs = renderer.info.programs;
        const batches = new Map();
        scene.traverseVisible(object => {
            if (!object.isMesh || object === mirrorFloor) return;
            const key = Array.isArray(object.material) ? object.material[0] : object.material;
            if (!batches.has(key)) batches.set(key, []);
            batches.get(key).push(object);
        });
        await precompile(renderer, scene, camera);
        if (mirrorFloor && mirrorFloor.visible && !lost) await precompile(renderer, scene, camera, mirrorFloor.getRenderTarget());
        const show = (batch, value) => batch.forEach(mesh => { mesh.visible = value; });
        batches.forEach(batch => show(batch, false));
        renderer.setScissor(0, 0, 1, 1);
        renderer.setScissorTest(true);
        try {
            let slice = performance.now();
            for (const batch of [[], ...batches.values()]) {
                if (lost || document.hidden) break;
                const before = programs.length;
                show(batch, true);
                reflectDirty = true;
                renderer.render(scene, camera);
                show(batch, false);
                if (programs.length > before) {
                    await drained(gl);
                    slice = performance.now();
                } else if (performance.now() - slice > 8) {
                    await breathe();
                    slice = performance.now();
                }
            }
            await drained(gl);
        } finally {
            batches.forEach(batch => show(batch, true));
            renderer.setScissorTest(false);
            reflectDirty = true;
        }
    }

    const corner = new Vector3();
    function measureScreen() {
        cars.forEach(car => {
            if (car.exit) return;
            let left = Infinity;
            let right = -Infinity;
            let top = Infinity;
            let bottom = -Infinity;
            car.corners.forEach(local => {
                corner.copy(local).applyMatrix4(car.rig.matrixWorld).project(camera);
                left = Math.min(left, corner.x);
                right = Math.max(right, corner.x);
                top = Math.min(top, -corner.y);
                bottom = Math.max(bottom, -corner.y);
            });
            car.screen = {
                left: (left + 1) / 2,
                right: (right + 1) / 2,
                top: (top + 1) / 2,
                bottom: (bottom + 1) / 2,
                x: (left + right + 2) / 4,
                y: (top + bottom + 2) / 4
            };
        });
    }

    function pick(clientX, clientY) {
        if (lost) return null;
        const rect = canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return null;
        const x = (clientX - rect.left) / rect.width;
        const y = (clientY - rect.top) / rect.height;
        let best = null;
        let distance = Infinity;
        cars.forEach(car => {
            const box = car.screen;
            if ((car.exit && !car.exit.back) || !box || x < box.left || x > box.right || y < box.top || y > box.bottom) return;
            const gap = Math.hypot(x - box.x, y - box.y);
            if (gap < distance) {
                distance = gap;
                best = car.id;
            }
        });
        return best;
    }

    function setHover(id) {
        if (hovered === id) return;
        hovered = id;
        requestRender();
    }

    function setSway(amount) {
        view.swayTarget = Math.max(-1, Math.min(1, amount));
        reflectDirty = true;
        requestRender();
    }

    function setScroll(amount) {
        if (reduced) return;
        view.scroll = amount;
        requestRender();
    }

    function drive(id, { clear = 0.7, onClear = null } = {}) {
        const car = cars.find(item => item.id === id);
        if (!car || (car.exit && !car.exit.back) || lost) {
            if (onClear) onClear();
            return Promise.resolve();
        }
        hovered = null;
        const back = car.exit;
        const progress = back ? back.progress : 0;
        const duration = reduced ? 0.001 : EXIT_SECONDS;
        if (back) back.resolve();
        return new Promise(resolve => {
            car.exit = {
                from: back ? back.from : car.pull.value,
                time: exitTime(progress) * duration,
                progress,
                duration,
                back: false,
                clear,
                cleared: false,
                onClear,
                done: false,
                resolve
            };
            requestRender();
        });
    }

    function home(id) {
        const pending = cars.filter(car => car.exit && (!id || car.id === id));
        return Promise.all(pending.map(car => new Promise(resolve => {
            const exit = car.exit;
            if (exit.back) {
                exit.waiters.push(resolve);
                return;
            }
            exit.resolve();
            const waiters = [resolve];
            car.exit = {
                ...exit,
                back: true,
                start: exit.progress,
                time: 0,
                duration: reduced ? 0.001 : RETURN_SECONDS * Math.max(0.5, Math.min(1, exit.progress * 1.4)),
                waiters,
                resolve: () => waiters.splice(0).forEach(done => done())
            };
            reflectDirty = true;
            requestRender();
        })));
    }

    function reset() {
        cars.forEach(car => {
            if (car.exit) car.exit.resolve();
            car.exit = null;
            car.pull.value = 0;
            car.pull.velocity = 0;
            place(car, 0, 0);
        });
        view.follow.value = 0;
        view.follow.velocity = 0;
        hovered = null;
        reflectDirty = true;
        requestRender();
    }

    function setVisible(value) {
        visible = value;
        if (visible) requestRender();
        else settling = Infinity;
    }

    function park() {
        cars.forEach(car => {
            const exit = car.exit;
            if (!exit) return;
            if (!exit.back && !exit.cleared) {
                exit.cleared = true;
                if (exit.onClear) exit.onClear();
            }
            car.exit = null;
            car.pull.value = 0;
            car.pull.velocity = 0;
            car.screen = null;
            place(car, 0, 0);
            exit.resolve();
        });
        hovered = null;
    }

    canvas.addEventListener("webglcontextlost", event => {
        event.preventDefault();
        lost = true;
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
        last = 0;
        if (options.onLost) options.onLost();
        park();
    });

    canvas.addEventListener("webglcontextrestored", () => {
        lost = false;
        reflectDirty = true;
        if (options.onRestored) options.onRestored();
        resize();
    });

    narrowQuery.addEventListener("change", resize);
    resize();
    try {
        await warm();
    } catch (error) {
        console.warn(error);
    }
    warmed = true;
    requestRender();

    return { anchors, drive, home, pick, reset, resize, setHover, setScroll, setSway, setVisible, renderer };
}
