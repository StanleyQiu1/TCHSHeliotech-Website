import { rng } from "../cruizer-particles/solid.mjs";

export const SEED = 20261220;

const BODY = { x0: -2.3, x1: 2.0, rz: 0.72, ry: 0.54, cy: 0.64, floor: 0.26, peak: 0.32, round: 0.62 };
const CANOPY = { cx: -0.55, cy: 1.02, rx: 0.95, ry: 0.46, rz: 0.52 };
const PANEL = { x0: -2.6, x1: 2.3, z: 1.0, y: 1.64, thick: 0.05 };
const WHEEL = { r: 0.56, tube: 0.045, spokes: 28 };
const FRONT = { x: -0.95, z: 0.98 };
const REAR = { x: 2.15, z: 0, r: 0.5 };

const profile = u => {
    const a = Math.log(0.5) / Math.log(BODY.peak);
    return Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(u, a))), BODY.round);
};

const bodyPoint = (u, theta) => {
    const r = profile(u);
    const x = BODY.x0 + u * (BODY.x1 - BODY.x0);
    return [x, BODY.cy + Math.sin(theta) * BODY.ry * r, Math.cos(theta) * BODY.rz * r];
};

const weighted = (weights, random) => {
    const cdf = [];
    let sum = 0;
    for (const w of weights) cdf.push((sum += w));
    return () => {
        const t = random() * sum;
        let lo = 0;
        let hi = cdf.length - 1;
        while (lo < hi) {
            const mid = (lo + hi) >> 1;
            if (cdf[mid] < t) lo = mid + 1;
            else hi = mid;
        }
        return lo;
    };
};

const fairing = random => {
    const cells = 600;
    const weights = [];
    for (let i = 0; i < cells; i++) {
        const u0 = i / cells;
        const u1 = (i + 1) / cells;
        const a = bodyPoint(u0, 0);
        const b = bodyPoint(u1, 0);
        const r = profile((u0 + u1) / 2);
        const ds = Math.hypot(b[0] - a[0], (profile(u1) - profile(u0)) * BODY.rz);
        weights.push(ds * Math.PI * Math.sqrt((BODY.rz * BODY.rz + BODY.ry * BODY.ry) / 2) * r * 2);
    }
    const pick = weighted(weights, random);
    return () => {
        for (;;) {
            const u = (pick() + random()) / cells;
            const theta = random() * Math.PI * 2;
            const p = bodyPoint(u, theta);
            if (p[1] >= BODY.floor) return { at: p, depth: 0.04 };
        }
    };
};

const canopy = random => () => {
    for (;;) {
        const x = random() * 2 - 1;
        const y = random() * 2 - 1;
        const z = random() * 2 - 1;
        const n = Math.hypot(x, y, z);
        if (n === 0 || n > 1 || y < 0) continue;
        const k = 1 / n;
        return { at: [CANOPY.cx + x * k * CANOPY.rx, CANOPY.cy + y * k * CANOPY.ry, z * k * CANOPY.rz], depth: 0.02 };
    }
};

const panelTop = random => () => ({ at: [PANEL.x0 + random() * (PANEL.x1 - PANEL.x0), PANEL.y + PANEL.thick, (random() * 2 - 1) * PANEL.z], depth: 0 });
const panelBottom = random => () => ({ at: [PANEL.x0 + random() * (PANEL.x1 - PANEL.x0), PANEL.y, (random() * 2 - 1) * PANEL.z], depth: 0.12 });
const panelEdge = random => () => {
    const side = random() * 4 | 0;
    const along = random();
    const y = PANEL.y + random() * PANEL.thick;
    if (side < 2) return { at: [PANEL.x0 + along * (PANEL.x1 - PANEL.x0), y, side ? PANEL.z : -PANEL.z], depth: 0 };
    return { at: [side === 2 ? PANEL.x0 : PANEL.x1, y, (along * 2 - 1) * PANEL.z], depth: 0 };
};

const segment = (a, b, depth, random) => () => {
    const t = random();
    return { at: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], depth };
};

const posts = random => {
    const lines = [];
    for (const x of [-1.45, 0.75]) for (const s of [-1, 1]) lines.push(segment([x, 0.98, s * 0.4], [x, PANEL.y, s * 0.55], 0.1, random));
    return () => lines[random() * lines.length | 0]();
};

const wheelAt = (cx, cz, r, normalSign, random) => {
    const spokeLine = () => {
        const k = random() * WHEEL.spokes | 0;
        const a = (k / WHEEL.spokes) * Math.PI * 2 + (k % 2 ? 0.05 : -0.05);
        const t = 0.06 + random() * 0.94;
        return { at: [cx + Math.cos(a) * r * t, r + Math.sin(a) * r * t, cz + (random() - 0.5) * 0.02], depth: 0.14 };
    };
    const tire = () => {
        const a = random() * Math.PI * 2;
        const b = random() * Math.PI * 2;
        const rr = r + Math.cos(b) * WHEEL.tube;
        return { at: [cx + Math.cos(a) * rr, r + Math.sin(a) * rr, cz + Math.sin(b) * WHEEL.tube * 1.6], depth: 0.06 };
    };
    const rim = () => {
        const a = random() * Math.PI * 2;
        const rr = r - 0.07;
        return { at: [cx + Math.cos(a) * rr, r + Math.sin(a) * rr, cz + (random() - 0.5) * 0.06], depth: 0.1 };
    };
    return { spokeLine, tire, rim, normalSign };
};

const frame = random => {
    const hoopR = 0.55;
    const hoop = () => {
        const a = Math.PI * random();
        return { at: [0.7, 1.0 + Math.sin(a) * hoopR * 0.5, Math.cos(a) * hoopR], depth: 0.1 };
    };
    const lines = [
        segment([FRONT.x, WHEEL.r, FRONT.z], [FRONT.x, 0.62, 0.55], 0.12, random),
        segment([FRONT.x, WHEEL.r, -FRONT.z], [FRONT.x, 0.62, -0.55], 0.12, random),
        segment([REAR.x, REAR.r, 0], [1.1, 0.7, 0.18], 0.12, random),
        segment([REAR.x, REAR.r, 0], [1.1, 0.7, -0.18], 0.12, random),
        segment([-0.3, 0.5, 0.65], [0.9, 0.5, 0.45], 0.12, random),
        segment([-0.3, 0.5, -0.65], [0.9, 0.5, -0.45], 0.12, random)
    ];
    return () => (random() < 0.4 ? hoop() : lines[random() * lines.length | 0]());
};

export function buildClassic(count) {
    const random = rng(SEED);
    const left = wheelAt(FRONT.x, -FRONT.z, WHEEL.r, 1, random);
    const right = wheelAt(FRONT.x, FRONT.z, WHEEL.r, 1, random);
    const rear = wheelAt(REAR.x, REAR.z, REAR.r, 1, random);
    const wheels = [left, right, rear];
    const wheelPart = key => () => wheels[random() * 3 | 0][key]();
    const parts = [
        [0.42, fairing(random)],
        [0.14, canopy(random)],
        [0.085, panelTop(random)],
        [0.075, panelBottom(random)],
        [0.03, panelEdge(random)],
        [0.03, posts(random)],
        [0.085, wheelPart("tire")],
        [0.07, wheelPart("spokeLine")],
        [0.02, wheelPart("rim")],
        [0.045, frame(random)]
    ];
    const pick = weighted(parts.map(part => part[0]), random);
    const points = [];
    for (let i = 0; i < count; i++) points.push(parts[pick()][1]());
    return points;
}
