import * as THREE from "three";
import { LAG, LIFT, NOISE_RATE, SCATTER, SQUEEZE } from "./cruizer-choreo.js?v=6";
import { decode } from "./cruizer-points.js?v=1";
import { CAP, FOV, STAGES, seatsOf } from "./cruizer-stage.js?v=1";

const f = value => value.toFixed(5);

const vertex = `
uniform float uW;
uniform float uYaw;
uniform float uSilverA;
uniform float uSilverB;
uniform float uClassicA;
uniform float uClassicB;
uniform float uFocal;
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
    vec3 p = mix(position, aTarget.xyz, shape) * 0.92;
    vec3 r = vec3(p.x * c + p.z * s, p.y, -p.x * s + p.z * c);
    float arc = sin(3.14159265 * tp);
    float phase = uPhase * ${f(NOISE_RATE)};
    vec3 n = vec3(
        sin(aSeed.x * 41.0 + phase),
        cos(aSeed.z * 37.0 + phase * 1.3),
        sin(aSeed.x * 23.0 + aSeed.z * 17.0 + phase * 0.7)
    );
    vec3 q = mix(uSeatA, uSeatB, tp) + r * (1.0 - ${f(SQUEEZE)} * arc);
    q.y += arc * ${f(LIFT)} * (0.6 + 0.8 * aSeed.x);
    q += n * (arc * ${f(SCATTER)} + 0.012);
    vec4 view = viewMatrix * vec4(q, 1.0);
    gl_Position = projectionMatrix * view;
    float px = uSize * uFocal / max(0.5, -view.z);
    gl_PointSize = clamp(px * (0.75 + aSeed.z * 0.7) * (1.0 + 0.15 * arc), 1.2 * uRatio, 3.4 * uRatio);
    float silver = mix(uSilverA, uSilverB, smoothstep(0.3, 0.7, tp));
    vec3 gold = mix(vec3(1.0, 0.6235, 0.1098), vec3(1.0, 0.7098, 0.2784), aSeed.x);
    vec3 steel = mix(vec3(0.72, 0.77, 0.86), vec3(0.918, 0.941, 0.988), aSeed.x);
    float depth = mix(aSeed.w, aTarget.w, shape);
    float dim = mix(1.0, 0.24, min(1.0, depth * 1.6));
    vColor = mix(gold, steel, silver) * mix(dim, 1.0, arc * 0.35);
}
`;

const fragment = `
uniform float uAlpha;
varying vec3 vColor;
void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.12, d) * uAlpha;
    if (a < 0.01) discard;
    gl_FragColor = vec4(vColor * a, a);
}
`;

const PALETTE = [
    { body: 0x1c4fd0, cap: 0x3a6ae6, trim: 0xff9f1c, rough: 0.5 },
    { body: 0x143a9a, cap: 0x2f58c4, trim: 0xc7d3f0, rough: 0.55 },
    { body: 0x0c2870, cap: 0x1f449f, trim: 0x6f86c4, rough: 0.6 }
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

const numeralTexture = (digit, width, height) => {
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
        g.translate((canvas.width - advance * s) / 2, canvas.height * 0.52 - tall / 2 + 700 * s);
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
        body.castShadow = true;
        body.receiveShadow = true;
        const cap = new THREE.Mesh(
            new THREE.BoxGeometry(step.width + 0.1, CAP, step.depth + 0.1),
            new THREE.MeshStandardMaterial({ color: look.cap, roughness: 0.38, metalness: 0.2 })
        );
        cap.position.y = step.height + CAP / 2;
        cap.castShadow = true;
        cap.receiveShadow = true;
        const trim = new THREE.LineSegments(
            new THREE.EdgesGeometry(cap.geometry),
            new THREE.LineBasicMaterial({ color: look.trim, transparent: true, opacity: 0.7 })
        );
        trim.position.copy(cap.position);
        const face = new THREE.Mesh(
            new THREE.PlaneGeometry(step.width, step.height),
            new THREE.MeshBasicMaterial({
                map: numeralTexture(i + 1, step.width, step.height),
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
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(FOV, 1, 1, 400);
    const world = new THREE.Group();
    scene.add(world);

    scene.add(new THREE.HemisphereLight(0x8aa6f5, 0x040a2a, 1.15));
    const key = new THREE.DirectionalLight(0xfff0dc, 3.1);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.bias = -0.0006;
    key.shadow.normalBias = 0.03;
    key.shadow.radius = 5;
    scene.add(key, key.target);
    const rim = new THREE.DirectionalLight(0x5b82ff, 1.1);
    rim.position.set(9, 6, -9);
    scene.add(rim);

    const floorFade = radial(256, [[0, "#ffffff"], [0.55, "#ffffff"], [1, "#000000"]]);
    const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(120, 80),
        new THREE.MeshStandardMaterial({ color: 0x050f3a, roughness: 1, metalness: 0, alphaMap: floorFade, transparent: true })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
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
        uFocal: { value: 600 },
        uSize: { value: 0.03 },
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
        blendDst: THREE.OneMinusSrcAlphaFactor
    });
    const cloud = new THREE.Points(geometry, material);
    cloud.frustumCulled = false;
    scene.add(cloud);

    let width = 1;
    let height = 1;
    let layout = "";
    let steps = [];
    let seats = [];
    const baseAlpha = Math.min(0.9, Math.max(0.3, 40000 / points.count));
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
        seats = seatsOf(stage);
        layout = name;
        const wide = stage.steps.reduce((m, s) => Math.max(m, Math.abs(s.x) + s.width / 2), 0);
        const bound = wide + 4;
        key.position.set(-8, 15, 11);
        key.target.position.set(0, 0, 0);
        key.shadow.camera.left = -bound;
        key.shadow.camera.right = bound;
        key.shadow.camera.top = 12;
        key.shadow.camera.bottom = -12;
        key.shadow.camera.near = 1;
        key.shadow.camera.far = 60;
        key.shadow.camera.updateProjectionMatrix();
        renderer.shadowMap.needsUpdate = true;
    };

    const placeCamera = fit => {
        const { stage, distance, shiftX, shiftY } = fit;
        const sin = Math.sin(stage.pitch);
        const cos = Math.cos(stage.pitch);
        const t = stage.target;
        camera.position.set(t[0], t[1] + distance * sin, t[2] + distance * cos);
        camera.up.set(0, 1, 0);
        camera.lookAt(t[0], t[1], t[2]);
        camera.aspect = width / height;
        camera.setViewOffset(width, height, -shiftX, -shiftY, width, height);
        camera.updateProjectionMatrix();
        uniforms.uFocal.value = (height / 2) / Math.tan((FOV * Math.PI) / 360) * renderer.getPixelRatio();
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
                step.face.material.opacity = 0.42 + 0.58 * on;
                step.trim.material.opacity = 0.45 + 0.55 * on;
            });
        },
        phase(value) {
            uniforms.uPhase.value = value;
        },
        draw() {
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
            renderer.dispose();
            renderer.forceContextLoss();
        }
    };
}
