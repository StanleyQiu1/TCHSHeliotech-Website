import * as THREE from "three";
import { LAG, NOISE_RATE, PITCH } from "./cruizer-choreo.js";

const HEADER = 40;

const seeded = seed => {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
};

export function decode(buffer, take) {
    const view = new DataView(buffer);
    if (buffer.byteLength < HEADER || view.getUint32(0, true) !== 0x315a5243) throw new Error("bad model");
    const total = view.getUint32(4, true);
    if (buffer.byteLength < HEADER + total * 7) throw new Error("short model");
    const count = Math.min(total, take);
    const lo = [0, 1, 2].map(k => view.getFloat32(8 + k * 4, true));
    const hi = [0, 1, 2].map(k => view.getFloat32(20 + k * 4, true));
    const raw = new Uint16Array(buffer, HEADER, total * 3);
    const depthAt = HEADER + total * 6;
    const depth = new Uint8Array(buffer, depthAt, total);
    const position = new Float32Array(count * 3);
    const seed = new Float32Array(count * 4);
    const random = seeded(20261207);
    const mid = lo.map((l, k) => (l + hi[k]) / 2);
    for (let i = 0; i < count; i++) {
        let x = 0;
        for (let k = 0; k < 3; k++) {
            const v = lo[k] + (raw[i * 3 + k] / 65535) * (hi[k] - lo[k]);
            position[i * 3 + k] = k === 1 ? v - lo[1] - (hi[1] - lo[1]) / 2 : v - mid[k];
            if (k === 0) x = (v - lo[0]) / (hi[0] - lo[0]);
        }
        seed[i * 4] = random();
        seed[i * 4 + 1] = Math.min(1, x * 0.8 + random() * 0.2);
        seed[i * 4 + 2] = random();
        seed[i * 4 + 3] = depth[i] / 255;
    }
    return { position, seed, count };
}

const f = value => value.toFixed(5);

const vertex = `
uniform float uW;
uniform float uYawA;
uniform float uYawB;
uniform float uSilverA;
uniform float uSilverB;
uniform float uScale;
uniform float uSize;
uniform float uPhase;
uniform float uDir;
uniform vec2 uCenter;
attribute vec4 aSeed;
varying vec3 vColor;
varying float vAlpha;
void main() {
    float tp = clamp(uW * ${f(1 + LAG)} - aSeed.y * ${f(LAG)}, 0.0, 1.0);
    tp = tp * tp * (3.0 - 2.0 * tp);
    float yaw = mix(uYawA, uYawB, tp);
    float c = cos(yaw);
    float s = sin(yaw);
    vec3 p = position;
    vec3 r = vec3(p.x * c + p.z * s, p.y, -p.x * s + p.z * c);
    vec2 xy = vec2(r.x, r.y * ${f(Math.cos(PITCH))} - r.z * ${f(Math.sin(PITCH))});
    float arc = sin(3.14159265 * tp);
    float phase = uPhase * ${f(NOISE_RATE)};
    vec2 n = vec2(sin(aSeed.x * 41.0 + phase), cos(aSeed.z * 37.0 + phase * 1.3));
    xy += vec2(uDir * arc * (0.5 + 1.6 * aSeed.x), 0.0) + n * arc * 0.55;
    xy += n * 0.012;
    vec2 pos = uCenter + xy * uScale;
    gl_Position = projectionMatrix * vec4(pos, 0.0, 1.0);
    gl_PointSize = uSize * (0.75 + aSeed.z * 0.7) * (1.0 - 0.3 * arc);
    float silver = mix(uSilverA, uSilverB, tp);
    vec3 gold = mix(vec3(1.0, 0.6235, 0.1098), vec3(1.0, 0.7098, 0.2784), aSeed.x);
    vec3 steel = mix(vec3(0.72, 0.77, 0.86), vec3(0.918, 0.941, 0.988), aSeed.x);
    float dim = mix(1.0, 0.24, min(1.0, aSeed.w * 1.6));
    vColor = mix(gold, steel, silver) * dim * (1.0 + arc * 0.7);
    vAlpha = 1.0;
}
`;

const fragment = `
uniform float uAlpha;
varying vec3 vColor;
varying float vAlpha;
void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.12, d) * uAlpha * vAlpha;
    if (a < 0.01) discard;
    gl_FragColor = vec4(vColor * a, a);
}
`;

export function createCruizer(canvas, { points, dpr = 1, onLost }) {
    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: "low-power" });
    renderer.setPixelRatio(Math.min(2, dpr));
    renderer.setClearColor(0x000000, 0);
    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(0, 1, 1, 0, -10, 10);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(points.position, 3));
    geometry.setAttribute("aSeed", new THREE.BufferAttribute(points.seed, 4));
    const uniforms = {
        uW: { value: 0 },
        uYawA: { value: 0 },
        uYawB: { value: 0 },
        uSilverA: { value: 0 },
        uSilverB: { value: 0 },
        uScale: { value: 60 },
        uSize: { value: 2 },
        uPhase: { value: 0 },
        uDir: { value: 1 },
        uCenter: { value: new THREE.Vector2() },
        uAlpha: { value: 0.3 }
    };
    const material = new THREE.ShaderMaterial({
        uniforms,
        vertexShader: vertex,
        fragmentShader: fragment,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendEquation: THREE.AddEquation,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneFactor
    });
    const cloud = new THREE.Points(geometry, material);
    cloud.frustumCulled = false;
    scene.add(cloud);

    let width = 1;
    let height = 1;
    const baseAlpha = Math.min(0.9, Math.max(0.16, 26000 / points.count));
    const lost = event => {
        event.preventDefault();
        if (onLost) onLost();
    };
    canvas.addEventListener("webglcontextlost", lost);

    return {
        ready: () => renderer.compileAsync(scene, camera),
        resize(w, h) {
            width = Math.max(1, w);
            height = Math.max(1, h);
            renderer.setSize(width, height, false);
            camera.left = 0;
            camera.right = width;
            camera.top = height;
            camera.bottom = 0;
            camera.updateProjectionMatrix();
        },
        set(state, center, scale) {
            uniforms.uW.value = state.w;
            uniforms.uYawA.value = state.yawA;
            uniforms.uYawB.value = state.yawB;
            uniforms.uSilverA.value = state.silverA;
            uniforms.uSilverB.value = state.silverB;
            uniforms.uDir.value = state.yawB >= state.yawA ? 1 : -1;
            uniforms.uCenter.value.set(center.x, height - center.y);
            uniforms.uScale.value = scale;
            uniforms.uSize.value = Math.min(3.4, Math.max(1.5, scale * 0.024)) * renderer.getPixelRatio();
            uniforms.uAlpha.value = scale < 12 ? 0 : baseAlpha * 0.8 * (1 - 0.5 * Math.sin(Math.PI * state.w));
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
            renderer.dispose();
            renderer.forceContextLoss();
        }
    };
}
