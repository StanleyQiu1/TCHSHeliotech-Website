import { FIGURE } from "./podium-choreo.js";

export function rng(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

const H = FIGURE.height;
const tube = (density, ...keys) => ({ kind: "tube", density, keys: keys.map(([x, y, z, rx, rz]) => ({ x, y, z, rx, rz })) });
const ellipsoid = (density, cx, cy, cz, rx, ry, rz) => ({ kind: "ellipsoid", density, c: { x: cx, y: cy, z: cz }, r: { x: rx, y: ry, z: rz } });

const HELMET = { cy: H - 0.115, rx: 0.095, ry: 0.115, rz: 0.108 };
export const VISOR = { y: HELMET.cy + 0.008, half: 0.034, nz: 0.2 };

function limbs(s) {
    const lead = s > 0;
    const arm = lead
        ? [[0.192, 1.04, 0, 0.041, 0.04], [0.248, 0.82, 0.026, 0.033, 0.034], [0.268, 0.62, 0.066, 0.021, 0.022]]
        : [[-0.192, 1.04, 0, 0.041, 0.04], [-0.232, 0.81, -0.018, 0.033, 0.034], [-0.246, 0.61, -0.034, 0.021, 0.022]];
    const hand = lead ? [0.272, 0.555, 0.082] : [-0.25, 0.552, -0.04];
    const leg = lead
        ? [[0.074, 0.64, 0, 0.064, 0.064], [0.082, 0.34, 0.012, 0.045, 0.047], [0.086, 0.07, 0, 0.028, 0.03]]
        : [[-0.074, 0.64, 0, 0.064, 0.064], [-0.1, 0.34, 0.03, 0.045, 0.047], [-0.116, 0.07, 0.006, 0.028, 0.03]];
    const shoe = lead ? [0.088, 0.03, 0.04] : [-0.122, 0.03, 0.05];
    return [
        tube(1, ...arm),
        ellipsoid(0.55, hand[0], hand[1], hand[2], 0.024, 0.04, 0.03),
        ellipsoid(0.3, hand[0] + s * 0.004, hand[1] - 0.05, hand[2] + 0.006, 0.017, 0.032, 0.02),
        ellipsoid(0.25, hand[0] - s * 0.02, hand[1] + 0.012, hand[2] + 0.026, 0.009, 0.026, 0.01),
        tube(1, ...leg),
        ellipsoid(0.2, shoe[0], shoe[1], shoe[2], 0.034, 0.03, 0.072)
    ];
}

export const PARTS = [
    ellipsoid(1.0, 0.004, HELMET.cy, 0.005, HELMET.rx, HELMET.ry, HELMET.rz),
    tube(1, [0.004, 1.15, 0, 0.038, 0.038], [0.004, 1.1, 0, 0.044, 0.044]),
    tube(1, [0.004, 1.1, 0, 0.06, 0.05], [0.006, 1.065, 0, 0.19, 0.075], [0.004, 0.98, 0, 0.17, 0.085], [0, 0.84, 0, 0.134, 0.075], [-0.006, 0.72, 0, 0.11, 0.066], [-0.01, 0.63, 0, 0.128, 0.075], [-0.01, 0.55, 0, 0.115, 0.07]),
    ...limbs(-1),
    ...limbs(1)
];

const perimeter = (a, b) => Math.PI * (3 * (a + b) - Math.sqrt((3 * a + b) * (a + 3 * b)));

function segments(part) {
    if (part.kind === "ellipsoid") {
        const { x, y, z } = part.r;
        const p = 1.6075;
        const area = 4 * Math.PI * Math.pow((Math.pow(x * y, p) + Math.pow(x * z, p) + Math.pow(y * z, p)) / 3, 1 / p);
        return [{ part, area: area * part.density }];
    }
    const out = [];
    for (let i = 0; i < part.keys.length - 1; i++) {
        const a = part.keys[i];
        const b = part.keys[i + 1];
        const length = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
        const mean = (perimeter(a.rx, a.rz) + perimeter(b.rx, b.rz)) / 2;
        out.push({ part, a, b, area: length * mean * part.density });
    }
    return out;
}

const rim = nz => 0.82 + 0.18 * (1 - Math.pow(Math.min(1, Math.abs(nz)), 1.4));

function drawTube(segment, random) {
    const { a, b } = segment;
    const widest = Math.max(perimeter(a.rx, a.rz), perimeter(b.rx, b.rz));
    for (;;) {
        const t = random();
        const here = perimeter(a.rx + (b.rx - a.rx) * t, a.rz + (b.rz - a.rz) * t);
        if (random() * widest > here) continue;
        const theta = random() * Math.PI * 2;
        const rx = a.rx + (b.rx - a.rx) * t;
        const rz = a.rz + (b.rz - a.rz) * t;
        const nz = Math.sin(theta) / rz;
        const nx = Math.cos(theta) / rx;
        const nzUnit = nz / Math.hypot(nx, nz);
        if (random() > rim(nzUnit)) continue;
        return {
            x: a.x + (b.x - a.x) * t + Math.cos(theta) * rx,
            y: a.y + (b.y - a.y) * t,
            z: a.z + (b.z - a.z) * t + Math.sin(theta) * rz,
            nz: nzUnit
        };
    }
}

function drawEllipsoid(part, random) {
    const { r, c } = part;
    for (;;) {
        const u = random() * 2 - 1;
        const phi = random() * Math.PI * 2;
        const s = Math.sqrt(1 - u * u);
        const dir = { x: s * Math.cos(phi), y: u, z: s * Math.sin(phi) };
        const gx = dir.x * r.y * r.z;
        const gy = dir.y * r.x * r.z;
        const gz = dir.z * r.x * r.y;
        const grad = Math.hypot(gx, gy, gz);
        const peak = Math.max(r.x * r.y, r.x * r.z, r.y * r.z);
        if (random() * peak > grad) continue;
        const nz = gz / grad;
        if (random() > rim(nz)) continue;
        return { x: c.x + dir.x * r.x, y: c.y + dir.y * r.y, z: c.z + dir.z * r.z, nz, dir };
    }
}

const inVisor = sample => sample.nz > VISOR.nz && Math.abs(sample.y - VISOR.y) < VISOR.half;

function drawVisor(random) {
    for (;;) {
        const sample = drawEllipsoid(PARTS[0], random);
        if (inVisor(sample)) return sample;
    }
}

export function buildFigure(count, seed = 7, visorShare = 0.03) {
    const random = rng(seed);
    const parts = PARTS.flatMap(segments);
    const total = parts.reduce((sum, item) => sum + item.area, 0);
    const rest = new Float32Array(count * 3);
    const seeds = new Float32Array(count * 4);
    const meta = new Float32Array(count * 4);
    const visors = Math.round(count * visorShare);
    const bodies = count - visors;
    let n = 0;
    const put = (p, isVisor) => {
        const jitter = 0.0035;
        rest[n * 3] = p.x + (random() - 0.5) * jitter;
        rest[n * 3 + 1] = Math.max(0, p.y + (random() - 0.5) * jitter);
        rest[n * 3 + 2] = p.z + (random() - 0.5) * jitter;
        const r = random();
        seeds[n * 4] = random();
        seeds[n * 4 + 1] = random();
        seeds[n * 4 + 2] = random();
        seeds[n * 4 + 3] = random();
        const height = Math.min(1, Math.max(0, rest[n * 3 + 1] / H));
        meta[n * 4] = Math.min(1, Math.max(0, 0.5 * (1 - height) + 0.5 * random()));
        meta[n * 4 + 1] = 0.0105 + 0.007 * r * r;
        meta[n * 4 + 2] = Math.pow(random(), 4);
        meta[n * 4 + 3] = isVisor ? 1 : 0;
        n++;
    };
    let carry = 0;
    for (const item of parts) {
        const exact = (bodies * item.area) / total + carry;
        const share = Math.min(bodies - n, Math.round(exact));
        carry = exact - share;
        for (let i = 0; i < share; i++) {
            const sample = item.part.kind === "tube" ? drawTube(item, random) : drawEllipsoid(item.part, random);
            put(sample, item.part === PARTS[0] && inVisor(sample));
        }
    }
    const torso = parts.find(item => item.part === PARTS[2]);
    while (n < bodies) put(drawTube(torso, random), false);
    while (n < count) put(drawVisor(random), true);
    return { count, rest, seeds, meta };
}
