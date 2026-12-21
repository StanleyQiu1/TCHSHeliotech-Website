import * as THREE from "three";
import { LAG, LIFT, NOISE_RATE, SCATTER, SQUEEZE } from "./cruizer-choreo.js?v=8";
import { decode } from "./cruizer-points.js?v=1";
import { CAP, FOV, STAGES, seatsOf } from "./cruizer-stage.js?v=5";
import { buildLook } from "./cruizer-looks.js?v=1";

const f = value => value.toFixed(5);
const RIDE = 0.12;
const CRUIZER_SCALE = 1.1;
const CLASSIC_SCALE = 1.1;

const vertex = `
uniform float uW;
uniform float uYaw;
uniform float uSilverA;
uniform float uSilverB;
uniform float uClassicA;
uniform float uClassicB;
uniform float uDist;
uniform float uSize;
uniform float uPhase;
uniform float uRatio;
uniform vec3 uSeatA;
uniform vec3 uSeatB;
attribute vec4 aSeed;
attribute vec4 aTarget;
varying vec3 vColor;
void main() {
    float tp = clamp(uW * ${f(1 + LAG)} - aSeed.y * ${f(LAG)}, 0.0, 1.0);
    tp = tp * tp * (3.0 - 2.0 * tp);
    float c = cos(uYaw);
    float s = sin(uYaw);
    float shape = mix(uClassicA, uClassicB, tp);
    vec3 p = mix(position * ${f(CRUIZER_SCALE)}, aTarget.xyz * ${f(CLASSIC_SCALE)}, shape);
    vec3 r = vec3(p.x * c + p.z * s, p.y, -p.x * s + p.z * c);
    float arc = sin(3.14159265 * tp);
    float phase = uPhase * ${f(NOISE_RATE)};
    vec3 n = vec3(
        sin(aSeed.x * 41.0 + phase),
        cos(aSeed.z * 37.0 + phase * 1.3),
        sin(aSeed.x * 23.0 + aSeed.z * 17.0 + phase * 0.7)
    );
    vec3 q = mix(uSeatA, uSeatB, tp) + r * (1.0 - ${f(SQUEEZE)} * arc);
    q.y += ${f(RIDE)} + arc * ${f(LIFT)} * (0.6 + 0.8 * aSeed.x);
    q += n * (arc * ${f(SCATTER)} + 0.003);
    vec4 view = viewMatrix * vec4(q, 1.0);
    gl_Position = projectionMatrix * view;
    float near = mix(1.0, uDist / max(0.5, -view.z), 0.25);
    gl_PointSize = clamp(uSize * near * (0.9 + aSeed.z * 0.2) * (1.0 + 0.15 * arc), 1.0 * uRatio, 5.0 * uRatio);
    float silver = mix(uSilverA, uSilverB, smoothstep(0.3, 0.7, tp));
    vec3 gold = mix(vec3(1.0, 0.6235, 0.1098), vec3(1.0, 0.7098, 0.2784), aSeed.x);
    vec3 steel = mix(vec3(0.55, 0.68, 0.9), vec3(0.8, 0.9, 1.0), aSeed.x) * 0.45;
    float depth = mix(aSeed.w, aTarget.w, shape);
    float dim = mix(1.0, 0.24, min(1.0, depth * 1.6));
    float twinkle = 0.97 + 0.06 * sin(aSeed.z * 97.0 + uPhase * (1.4 + aSeed.x * 2.2));
    vColor = mix(gold, steel, silver) * mix(dim, 1.0, arc * 0.35) * twinkle;
}
`;

const fragment = `
uniform float uAlpha;
varying vec3 vColor;
void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.38, d) * uAlpha;
    if (a < 0.01) discard;
    gl_FragColor = vec4(vColor * a, a);
}
`;

const PALETTE = [
    { body: 0x0f2a6e, cap: 0x1b3d8f, trim: 0xff9f1c, rough: 0.5 },
    { body: 0x0b2158, cap: 0x15337a, trim: 0xc7d3f0, rough: 0.55 },
    { body: 0x081a48, cap: 0x102a66, trim: 0xa9b9e6, rough: 0.6 }
];

const radial = (size, stops) => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const g = canvas.getContext("2d");
    const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    for (const [at, color] of stops) grad.addColorStop(at, color);
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
};

const numeralTexture = (digit, width, height, mark = 0.52) => {
    const pathNode = document.querySelector(`#hx-digit-${digit} path`);
    const canvas = document.createElement("canvas");
    const w = 512;
    canvas.width = w;
    canvas.height = Math.max(64, Math.round((w * height) / width));
    const g = canvas.getContext("2d");
    if (pathNode) {
        const advance = Number(document.querySelector(`#hx-digit-${digit}`).dataset.w) || 700;
        const tall = canvas.height * 0.4;
        const s = tall / 700;
        g.save();
        g.translate((canvas.width - advance * s) / 2, canvas.height * mark - tall / 2 + 700 * s);
        g.scale(s, -s);
        g.lineJoin = "round";
        g.lineWidth = 3.2 / s;
        g.strokeStyle = "#ffffff";
        g.stroke(new Path2D(pathNode.getAttribute("d")));
        g.restore();
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
};

const buildSteps = (stage, group) => {
    const meshes = [];
    stage.steps.forEach((step, i) => {
        const look = PALETTE[i];
        const holder = new THREE.Group();
        holder.position.set(step.x, 0, step.z);
        const body = new THREE.Mesh(
            new THREE.BoxGeometry(step.width, step.height, step.depth),
            new THREE.MeshStandardMaterial({ color: look.body, roughness: look.rough, metalness: 0.12 })
        );
        body.position.y = step.height / 2;
        const cap = new THREE.Mesh(
            new THREE.BoxGeometry(step.width + 0.1, CAP, step.depth + 0.1),
            new THREE.MeshStandardMaterial({ color: look.cap, roughness: 0.38, metalness: 0.2 })
        );
        cap.position.y = step.height + CAP / 2;
        const trim = new THREE.LineSegments(
            new THREE.EdgesGeometry(cap.geometry),
            new THREE.LineBasicMaterial({ color: look.trim, transparent: true, opacity: 0.7 })
        );
        trim.position.copy(cap.position);
        const face = new THREE.Mesh(
            new THREE.PlaneGeometry(step.width, step.height),
            new THREE.MeshBasicMaterial({
                map: numeralTexture(i + 1, step.width, step.height, step.mark),
                color: look.trim,
                transparent: true,
                opacity: 0.55,
                depthWrite: false
            })
        );
        face.position.set(0, step.height / 2, step.depth / 2 + 0.006);
        holder.add(body, cap, trim, face);
        group.add(holder);
        meshes.push({ body, cap, trim, face, holder });
    });
    return meshes;
};

export { decode };

export function createPodium(canvas, { points, dpr = 1, onLost }) {
    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(2, dpr));
    renderer.setClearColor(0x000000, 0);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(FOV, 1, 1, 400);
    const world = new THREE.Group();
    scene.add(world);

    scene.add(new THREE.HemisphereLight(0x8aa6f5, 0x040a2a, 1.15));
    const key = new THREE.DirectionalLight(0xfff0dc, 3.1);
    scene.add(key, key.target);
    const rim = new THREE.DirectionalLight(0x5b82ff, 1.1);
    rim.position.set(9, 6, -9);
    scene.add(rim);

    const floorFade = radial(256, [[0, "#ffffff"], [0.55, "#ffffff"], [1, "#000000"]]);
    const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(120, 80),
        new THREE.MeshLambertMaterial({ color: 0x040c2c, alphaMap: floorFade, transparent: true })
    );
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);

    const contact = new THREE.Mesh(
        new THREE.PlaneGeometry(1, 1),
        new THREE.MeshBasicMaterial({ map: radial(128, [[0, "rgba(0,0,0,0.75)"], [1, "rgba(0,0,0,0)"]]), transparent: true, depthWrite: false })
    );
    contact.rotation.x = -Math.PI / 2;
    scene.add(contact);

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(points.position, 3));
    geometry.setAttribute("aTarget", new THREE.BufferAttribute(points.target, 4));
    geometry.setAttribute("aSeed", new THREE.BufferAttribute(points.seed, 4));
    const uniforms = {
        uW: { value: 0 },
        uYaw: { value: 0 },
        uSilverA: { value: 0 },
        uSilverB: { value: 0 },
        uClassicA: { value: 0 },
        uClassicB: { value: 0 },
        uDist: { value: 40 },
        uSize: { value: 2 },
        uPhase: { value: 0 },
        uRatio: { value: renderer.getPixelRatio() },
        uSeatA: { value: new THREE.Vector3() },
        uSeatB: { value: new THREE.Vector3() },
        uAlpha: { value: 0.3 }
    };
    const material = new THREE.ShaderMaterial({
        uniforms,
        vertexShader: vertex,
        fragmentShader: fragment,
        transparent: true,
        depthTest: true,
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendEquation: THREE.AddEquation,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneFactor
    });
    const cloud = new THREE.Points(geometry, material);
    cloud.frustumCulled = false;
    scene.add(cloud);
    const stagecraft = buildLook({ scene, renderer, cap: CAP, palette: PALETTE });
    const aim = new THREE.Vector3();
    const base = new THREE.Vector3();
    const sway = { x: 0, y: 0, tx: 0, ty: 0, at: 0 };

    let width = 1;
    let height = 1;
    let layout = "";
    let steps = [];
    let seats = [];
    let baseAlpha = Math.min(0.9, Math.max(0.16, 26000 / points.count));
    const lost = event => {
        event.preventDefault();
        if (onLost) onLost();
    };
    canvas.addEventListener("webglcontextlost", lost);

    const build = name => {
        for (const mesh of [...world.children]) {
            world.remove(mesh);
            mesh.traverse(node => {
                if (node.geometry) node.geometry.dispose();
                if (node.material) {
                    if (node.material.map) node.material.map.dispose();
                    node.material.dispose();
                }
            });
        }
        const stage = STAGES[name];
        steps = buildSteps(stage, world);
        stagecraft.restyle(stage, world, steps);
        seats = seatsOf(stage);
        layout = name;
        const wide = stage.steps.reduce((m, s) => Math.max(m, Math.abs(s.x) + s.width / 2), 0);
        const bound = wide + 4;
        key.position.set(-8, 15, 11);
        key.target.position.set(0, 0, 0);
    };

    const placeCamera = fit => {
        const { stage, distance, shiftX, shiftY } = fit;
        const sin = Math.sin(stage.pitch);
        const cos = Math.cos(stage.pitch);
        const t = stage.target;
        camera.position.set(t[0], t[1] + distance * sin, t[2] + distance * cos);
        camera.up.set(0, 1, 0);
        camera.lookAt(t[0], t[1], t[2]);
        aim.set(t[0], t[1], t[2]);
        base.copy(camera.position);
        stagecraft.fit(distance);
        camera.aspect = width / height;
        camera.setViewOffset(width, height, -shiftX, -shiftY, width, height);
        camera.updateProjectionMatrix();
        uniforms.uDist.value = distance;
        const size = Math.min(3.4, Math.max(1.5, fit.unit * 0.0276));
        uniforms.uSize.value = size * renderer.getPixelRatio();
        baseAlpha = Math.min(0.9, Math.max(0.08, (26000 / points.count) * ((fit.unit * 0.0276) / size) ** 2));
    };

    return {
        ready: () => renderer.compileAsync(scene, camera),
        resize(w, h) {
            width = Math.max(1, w);
            height = Math.max(1, h);
            renderer.setSize(width, height, false);
        },
        fit(fit) {
            if (fit.name !== layout) build(fit.name);
            placeCamera(fit);
        },
        set(state, emphasis) {
            uniforms.uW.value = state.w;
            uniforms.uYaw.value = state.yaw;
            uniforms.uSilverA.value = state.silverA;
            uniforms.uSilverB.value = state.silverB;
            uniforms.uClassicA.value = state.classicA;
            uniforms.uClassicB.value = state.classicB;
            uniforms.uSeatA.value.fromArray(seats[state.stepA]);
            uniforms.uSeatB.value.fromArray(seats[state.stepB]);
            uniforms.uAlpha.value = baseAlpha * 0.8 * (1 - 0.25 * Math.sin(Math.PI * state.w));
            const lift = Math.sin(Math.PI * state.w);
            const w = Math.min(1, Math.max(0, state.w));
            const a = seats[state.stepA];
            const b = seats[state.stepB];
            contact.position.set(a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w + 0.03, a[2] + (b[2] - a[2]) * w);
            contact.scale.set(5.2, 2.1, 1);
            contact.rotation.z = state.yaw;
            contact.material.opacity = 1 - 0.85 * lift;
            steps.forEach((step, i) => {
                const on = emphasis[i];
                step.face.material.opacity = 0.8 + 0.2 * on;
                step.trim.material.opacity = 0.45 + 0.55 * on;
            });
        },
        phase(value) {
            uniforms.uPhase.value = value;
        },
        pointer(x, y) {
            sway.tx = x;
            sway.ty = y;
        },
        draw() {
            if (stagecraft) {
                const now = performance.now();
                const dt = sway.at ? Math.min(0.1, (now - sway.at) / 1000) : 0;
                sway.at = now;
                const k = 1 - Math.exp(-dt * 3.5);
                sway.x += (sway.tx - sway.x) * k;
                sway.y += (sway.ty - sway.y) * k;
                const offset = base.clone().sub(aim);
                offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), -sway.x * 0.06);
                const side = new THREE.Vector3(1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), -sway.x * 0.06);
                offset.applyAxisAngle(side, sway.y * 0.03);
                camera.position.copy(aim).add(offset);
                camera.lookAt(aim);
                stagecraft.frame(uniforms.uPhase.value);
            }
            renderer.render(scene, camera);
        },
        dispose() {
            canvas.removeEventListener("webglcontextlost", lost);
            geometry.dispose();
            material.dispose();
            world.traverse(node => {
                if (node.geometry) node.geometry.dispose();
                if (node.material) node.material.dispose();
            });
            stagecraft.dispose();
            renderer.dispose();
            renderer.forceContextLoss();
        }
    };
}
