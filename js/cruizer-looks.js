import * as THREE from "three";

const SKY = { top: new THREE.Color(0x06143f), haze: new THREE.Color(0x1a3a8e), ground: new THREE.Color(0x0a1c55) };

const dotVertex = `
uniform float uTime;
uniform float uRatio;
uniform float uSize;
uniform float uFar;
attribute vec4 aSeed;
varying float vFade;
void main() {
    vec3 p = position;
    p.x += sin(uTime * 0.07 + aSeed.x * 40.0) * aSeed.w;
    p.y += sin(uTime * 0.05 + aSeed.y * 30.0) * aSeed.w * 0.6;
    p.z += cos(uTime * 0.06 + aSeed.z * 50.0) * aSeed.w;
    vec4 view = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * view;
    float d = -view.z;
    vFade = clamp(1.0 - d / uFar, 0.0, 1.0) * (0.55 + 0.45 * aSeed.x);
    gl_PointSize = clamp(uSize * uRatio * (0.8 + 0.4 * aSeed.y) * (70.0 / max(d, 4.0)), 1.0 * uRatio, 4.0 * uRatio);
}
`;

const dotFragment = `
uniform vec3 uColor;
uniform float uAlpha;
varying float vFade;
void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.38, d) * uAlpha * vFade;
    if (a < 0.004) discard;
    gl_FragColor = vec4(uColor * a, a);
}
`;

const dots = (list, { color, alpha, size, far, ratio, drift = 0, seed = 1 }) => {
    const count = list.length / 3;
    const random = mulberry(seed);
    const seeds = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
        seeds[i * 4] = random();
        seeds[i * 4 + 1] = random();
        seeds[i * 4 + 2] = random();
        seeds[i * 4 + 3] = drift * (0.4 + random() * 0.6);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(list), 3));
    geometry.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 4));
    const material = new THREE.ShaderMaterial({
        uniforms: {
            uTime: { value: 0 },
            uRatio: { value: ratio },
            uSize: { value: size },
            uFar: { value: far },
            uColor: { value: new THREE.Color(color) },
            uAlpha: { value: alpha }
        },
        vertexShader: dotVertex,
        fragmentShader: dotFragment,
        transparent: true,
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendEquation: THREE.AddEquation,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneFactor
    });
    const cloud = new THREE.Points(geometry, material);
    cloud.frustumCulled = false;
    return cloud;
};

const mulberry = seed => {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
};

const skyDome = () => new THREE.Mesh(
    new THREE.SphereGeometry(300, 48, 24),
    new THREE.ShaderMaterial({
        uniforms: { uTop: { value: SKY.top }, uHaze: { value: SKY.haze }, uGround: { value: SKY.ground } },
        vertexShader: `varying vec3 vDir; void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `
            uniform vec3 uTop;
            uniform vec3 uHaze;
            uniform vec3 uGround;
            varying vec3 vDir;
            void main() {
                float y = vDir.y;
                vec3 c = y > 0.0 ? mix(uHaze, uTop, pow(smoothstep(0.0, 0.5, y), 0.7)) : mix(uHaze, uGround, smoothstep(0.0, 0.45, -y));
                gl_FragColor = vec4(c, 1.0);
            }`,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false
    })
);

const dustField = ratio => {
    const random = mulberry(7);
    const list = [];
    for (let i = 0; i < 2200; i++) list.push((random() * 2 - 1) * 34, random() * 20, -48 + random() * 62);
    return dots(list, { color: 0xbcd0ff, alpha: 0.5, size: 1.5, far: 90, ratio, drift: 0.9, seed: 11 });
};

const groundGrid = ratio => {
    const list = [];
    for (let x = -42; x <= 42; x += 1) for (let z = 10; z >= -90; z -= 1) list.push(x, 0.06, z);
    return dots(list, { color: 0x9fb6f2, alpha: 0.8, size: 1.5, far: 110, ratio, seed: 9 });
};

const boxDots = (step, cap, edgeColor) => {
    const edges = [];
    const faces = [];
    const hw = step.width / 2;
    const hd = step.depth / 2;
    const top = step.height + cap;
    const pitch = 0.05;
    const line = (a, b, out, gap) => {
        const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
        const n = Math.max(2, Math.round(len / gap));
        for (let i = 0; i <= n; i++) {
            const t = i / n;
            out.push(step.x + a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, step.z + a[2] + (b[2] - a[2]) * t);
        }
    };
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) line([sx * hw, 0, sz * hd], [sx * hw, top, sz * hd], edges, pitch);
    for (const y of [0, step.height, top]) {
        line([-hw, y, -hd], [hw, y, -hd], edges, pitch);
        line([-hw, y, hd], [hw, y, hd], edges, pitch);
        line([-hw, y, -hd], [-hw, y, hd], edges, pitch);
        line([hw, y, -hd], [hw, y, hd], edges, pitch);
    }
    for (let x = -hw; x <= hw; x += 0.22) line([x, top, -hd], [x, top, hd], faces, 0.22);
    for (let y = 0.22; y < step.height; y += 0.22) {
        line([-hw, y, hd], [hw, y, hd], faces, 0.22);
        line([-hw, y, -hd], [-hw, y, hd], faces, 0.22);
        line([hw, y, -hd], [hw, y, hd], faces, 0.22);
    }
    return { edges, faces, edgeColor };
};

export function buildLook({ scene, renderer, cap, palette }) {
    const ratio = renderer.getPixelRatio();
    const owned = [];
    const own = node => {
        owned.push(node);
        scene.add(node);
        return node;
    };
    own(skyDome());
    scene.fog = new THREE.Fog(SKY.haze, 40, 160);
    const moving = [own(dustField(ratio))];
    const ground = own(groundGrid(ratio));
    ground.renderOrder = 2;
    moving.push(ground);

    let stepDots = [];
    const restyle = (stage, world, steps) => {
        for (const node of stepDots) {
            scene.remove(node);
            node.geometry.dispose();
            node.material.dispose();
        }
        stepDots = [];
        stage.steps.forEach((step, i) => {
            const { edges, faces } = boxDots(step, cap, palette[i].trim);
            const edge = dots(edges, { color: palette[i].trim, alpha: 0.85, size: 1.6, far: 140, ratio, seed: 20 + i });
            const face = dots(faces, { color: 0x7f9be6, alpha: 0.6, size: 1.4, far: 140, ratio, seed: 30 + i });
            edge.renderOrder = 3;
            face.renderOrder = 3;
            stepDots.push(edge, face);
            scene.add(edge, face);
            steps[i].body.visible = false;
            steps[i].cap.visible = false;
            steps[i].trim.visible = false;
        });
    };

    const fit = distance => {
        scene.fog.near = distance * 1.05;
        scene.fog.far = distance * 3.6;
    };

    const frame = time => {
        for (const node of [...moving, ...stepDots]) node.material.uniforms.uTime.value = time;
    };

    const dispose = () => {
        for (const node of [...owned, ...stepDots]) {
            scene.remove(node);
            if (node.geometry) node.geometry.dispose();
            if (node.material) node.material.dispose();
        }
    };

    return { restyle, fit, frame, dispose };
}
