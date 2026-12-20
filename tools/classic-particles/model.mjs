import { rng } from "../cruizer-particles/solid.mjs";

export const SEED = 20261221;

const LINE = 0.02;
const SKIN = 0.4;
const GLASS = 0.24;
const SHADE = 0.62;
const BODY = { x0: -2.3, x1: 1.95, rz: 0.6, ry: 0.56, cy: 0.7, floor: 0.26, peak: 0.3, round: 0.58, rings: 9, lines: 8 };
const CANOPY = { x0: -1.85, x1: 0.36, base: 0.96, rise: 0.6, half: 0.47, peak: 0.52, hoops: 4 };
const TUB = { x: 0.36, top: 1.0, tail: 0.66 };
const PANEL = { x0: -0.42, x1: 2.5, z: 1.02, y: 1.66, thick: 0.045, cols: 9, rows: 4 };
const RAIL = 0.4;
const WHEEL = { r: 0.56, tube: 0.04, spokes: 16 };
const FRONT = { x: -0.95, z: 1.0, hub: 0.9 };
const REAR = { x: 2.05, z: 0, r: 0.5 };

const hump = (t, peak, round) => Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(t, Math.log(0.5) / Math.log(peak)))), round);
const profile = u => hump(u, BODY.peak, BODY.round);
const bodyX = u => BODY.x0 + u * (BODY.x1 - BODY.x0);
const bodyU = x => (x - BODY.x0) / (BODY.x1 - BODY.x0);

const bodyPoint = (u, theta) => {
    const r = profile(u);
    const c = Math.cos(theta);
    const s = Math.sin(theta);
    const squareZ = Math.sign(c) * Math.pow(Math.abs(c), 0.8);
    const squareY = Math.sign(s) * Math.pow(Math.abs(s), 0.8);
    return [bodyX(u), BODY.cy + squareY * BODY.ry * r, squareZ * BODY.rz * r];
};

const beamAt = (u, y) => {
    const r = profile(u);
    const sy = (y - BODY.cy) / (BODY.ry * r);
    if (!(Math.abs(sy) < 1)) return null;
    const s = Math.pow(Math.abs(sy), 1.25);
    return Math.pow(Math.sqrt(1 - s * s), 0.8) * BODY.rz * r;
};

const roofAt = (x, z) => {
    const u = bodyU(x);
    if (u <= 0 || u >= 1) return -Infinity;
    const r = profile(u);
    const cz = Math.abs(z) / (BODY.rz * r);
    if (!(cz < 1)) return -Infinity;
    const c = Math.pow(cz, 1.25);
    return BODY.cy + Math.pow(Math.sqrt(1 - c * c), 0.8) * BODY.ry * r;
};

const tubTop = x => (x < TUB.x ? TUB.top : TUB.top + (TUB.tail - TUB.top) * Math.min(1, (x - TUB.x) / (BODY.x1 - TUB.x)));

const canopyT = x => (x - CANOPY.x0) / (CANOPY.x1 - CANOPY.x0);
const canopyRise = t => CANOPY.rise * hump(t, CANOPY.peak, 0.7);
const canopyHalf = t => CANOPY.half * Math.pow(hump(t, CANOPY.peak, 0.7), 0.55);
const canopyPoint = (t, phi) => [
    CANOPY.x0 + t * (CANOPY.x1 - CANOPY.x0),
    CANOPY.base + Math.sin(phi) * canopyRise(t),
    Math.cos(phi) * canopyHalf(t)
];

const underGlass = p => {
    const t = canopyT(p[0]);
    if (t <= 0 || t >= 1 || p[1] < CANOPY.base) return false;
    const half = canopyHalf(t);
    if (!(Math.abs(p[2]) < half)) return false;
    return p[1] < CANOPY.base + canopyRise(t) * Math.sqrt(1 - (p[2] / half) ** 2);
};

const onBody = p => p[1] >= BODY.floor && !underGlass(p) && !(p[0] >= TUB.x && p[1] > tubTop(p[0]));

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

const mix = (parts, random) => {
    const pick = weighted(parts.map(part => part[0]), random);
    return () => parts[pick()][1]();
};

const jitter = (random, amount) => (random() - 0.5) * amount;

const segment = (a, b, depth, random, spread = 0.012) => () => {
    const t = random();
    return { at: [a[0] + (b[0] - a[0]) * t + jitter(random, spread), a[1] + (b[1] - a[1]) * t + jitter(random, spread), a[2] + (b[2] - a[2]) * t + jitter(random, spread)], depth };
};

const anyOf = (lines, random) => () => lines[random() * lines.length | 0]();

const fairing = random => {
    const cells = 600;
    const area = [];
    for (let i = 0; i < cells; i++) {
        const u0 = i / cells;
        const u1 = (i + 1) / cells;
        const ds = Math.hypot(bodyX(u1) - bodyX(u0), (profile(u1) - profile(u0)) * BODY.rz);
        area.push(ds * profile((u0 + u1) / 2));
    }
    const along = weighted(area, random);
    const stations = [];
    for (let k = 1; k < BODY.rings; k++) stations.push(k / BODY.rings);
    const station = weighted(stations.map(profile), random);
    const kept = make => () => {
        for (;;) {
            const p = make();
            if (p && onBody(p)) return p;
        }
    };
    const skin = kept(() => bodyPoint((along() + random()) / cells, random() * Math.PI * 2));
    const ring = kept(() => bodyPoint(stations[station()], random() * Math.PI * 2));
    const stringer = kept(() => bodyPoint(random(), ((random() * BODY.lines | 0) / BODY.lines) * Math.PI * 2));
    const waterline = y => kept(() => {
        const u = random();
        const height = typeof y === "function" ? y(bodyX(u)) : y;
        const z = beamAt(u, height);
        return z === null ? null : [bodyX(u), height, random() < 0.5 ? z : -z];
    });
    const chine = waterline(BODY.floor);
    const rim = waterline(x => (x >= TUB.x ? tubTop(x) : NaN));
    const line = make => () => ({ at: make(), depth: LINE });
    return mix([
        [0.5, () => ({ at: skin(), depth: SKIN })],
        [0.18, line(ring)],
        [0.18, line(stringer)],
        [0.08, line(chine)],
        [0.06, line(rim)]
    ], random);
};

const canopy = random => {
    const shown = make => () => {
        for (;;) {
            const p = make();
            if (p[1] > roofAt(p[0], p[2]) - 0.005) return p;
        }
    };
    const rails = [0, 0.25, 0.5, 0.75, 1].map(k => k * Math.PI);
    const rail = shown(() => canopyPoint(random(), rails[random() * rails.length | 0]));
    const hoop = shown(() => canopyPoint(((random() * CANOPY.hoops | 0) + 1) / (CANOPY.hoops + 1), random() * Math.PI));
    const glass = shown(() => canopyPoint(random(), random() * Math.PI));
    const sill = () => {
        for (;;) {
            const t = random();
            const gap = phi => {
                const p = canopyPoint(t, phi);
                return p[1] - roofAt(p[0], p[2]);
            };
            let lo = 0;
            let hi = Math.PI / 2;
            if (!(gap(hi) > 0)) continue;
            if (gap(lo) > 0) hi = lo;
            else for (let i = 0; i < 24; i++) {
                const mid = (lo + hi) / 2;
                if (gap(mid) > 0) hi = mid;
                else lo = mid;
            }
            return canopyPoint(t, random() < 0.5 ? hi : Math.PI - hi);
        }
    };
    return mix([
        [0.18, () => ({ at: rail(), depth: LINE })],
        [0.14, () => ({ at: hoop(), depth: LINE })],
        [0.2, () => ({ at: sill(), depth: LINE })],
        [0.48, () => ({ at: glass(), depth: GLASS })]
    ], random);
};

const seat = random => () => {
    if (random() < 0.3) return { at: [-0.4 + random() * 0.6, 0.5, (random() * 2 - 1) * 0.34], depth: SKIN };
    const t = random();
    return { at: [0.2 + t * 0.3, 0.5 + t * 0.62, (random() * 2 - 1) * 0.36], depth: SKIN };
};

const panel = random => {
    const w = PANEL.x1 - PANEL.x0;
    const top = PANEL.y + PANEL.thick;
    const across = () => (random() * 2 - 1) * PANEL.z;
    const fill = () => ({ at: [PANEL.x0 + random() * w, top, across()], depth: SKIN });
    const cellsX = () => ({ at: [PANEL.x0 + ((random() * (PANEL.cols + 1) | 0) / PANEL.cols) * w, top, across()], depth: 0 });
    const cellsZ = () => ({ at: [PANEL.x0 + random() * w, top, ((random() * (PANEL.rows + 1) | 0) / PANEL.rows * 2 - 1) * PANEL.z], depth: 0 });
    const edge = () => {
        const side = random() * 4 | 0;
        const along = random();
        const y = PANEL.y + random() * PANEL.thick;
        if (side < 2) return { at: [PANEL.x0 + along * w, y, side ? PANEL.z : -PANEL.z], depth: 0 };
        return { at: [side === 2 ? PANEL.x0 : PANEL.x1, y, (along * 2 - 1) * PANEL.z], depth: 0 };
    };
    const under = () => ({ at: [PANEL.x0 + random() * w, PANEL.y, across()], depth: SHADE });
    return mix([[0.26, fill], [0.22, cellsX], [0.2, cellsZ], [0.24, edge], [0.08, under]], random);
};

const struts = random => {
    const lines = [];
    const under = PANEL.y - 0.02;
    for (const s of [-1, 1]) {
        lines.push(segment([0.4, 0.95, s * 0.46], [0.4, under, s * RAIL], LINE, random));
        lines.push(segment([0.4, 0.95, s * 0.46], [-0.2, under, s * RAIL], LINE, random));
        lines.push(segment([0.4, 0.95, s * 0.46], [1.05, under, s * RAIL], LINE, random));
        lines.push(segment([1.7, 0.71, s * 0.14], [1.7, under, s * RAIL], LINE, random));
        lines.push(segment([1.7, 0.71, s * 0.14], [1.05, under, s * RAIL], LINE, random));
        lines.push(segment([PANEL.x0 + 0.1, under, s * RAIL], [PANEL.x1 - 0.1, under, s * RAIL], LINE, random));
        lines.push(segment([PANEL.x0 + 0.1, under, s * RAIL], [PANEL.x1 - 0.1, under, s * RAIL], LINE, random));
    }
    for (const x of [-0.2, 0.4, 1.05, 1.7]) lines.push(segment([x, under, -PANEL.z + 0.06], [x, under, PANEL.z - 0.06], LINE, random));
    return anyOf(lines, random);
};

const wheelAt = (cx, cz, r, random) => {
    const spoke = () => {
        const a = ((random() * WHEEL.spokes | 0) / WHEEL.spokes) * Math.PI * 2;
        const t = 0.1 + random() * 0.84;
        return { at: [cx + Math.cos(a) * r * t, r + Math.sin(a) * r * t, cz + jitter(random, 0.012)], depth: 0.2 };
    };
    const tire = () => {
        const a = random() * Math.PI * 2;
        const b = random() * Math.PI * 2;
        const rr = r + Math.cos(b) * WHEEL.tube;
        return { at: [cx + Math.cos(a) * rr, r + Math.sin(a) * rr, cz + Math.sin(b) * WHEEL.tube * 1.4], depth: 0 };
    };
    const rim = () => {
        const a = random() * Math.PI * 2;
        const rr = r - 0.09;
        return { at: [cx + Math.cos(a) * rr, r + Math.sin(a) * rr, cz + jitter(random, 0.04)], depth: 0.1 };
    };
    const hub = () => {
        const a = random() * Math.PI * 2;
        const rr = Math.sqrt(random()) * 0.07;
        return { at: [cx + Math.cos(a) * rr, r + Math.sin(a) * rr, cz + jitter(random, 0.1)], depth: 0 };
    };
    return mix([[0.47, tire], [0.29, spoke], [0.17, rim], [0.07, hub]], random);
};

const steering = random => {
    const lines = [];
    const axle = WHEEL.r;
    for (const s of [-1, 1]) {
        const hub = s * FRONT.hub;
        lines.push(segment([FRONT.x - 0.25, 0.8, s * 0.5], [FRONT.x, 0.76, hub], LINE, random));
        lines.push(segment([FRONT.x + 0.25, 0.8, s * 0.5], [FRONT.x, 0.76, hub], LINE, random));
        lines.push(segment([FRONT.x - 0.3, 0.36, s * 0.48], [FRONT.x, 0.36, hub], LINE, random));
        lines.push(segment([FRONT.x + 0.3, 0.36, s * 0.48], [FRONT.x, 0.36, hub], LINE, random));
        lines.push(segment([FRONT.x, 0.36, hub], [FRONT.x, 0.76, hub], LINE, random, 0.02));
        lines.push(segment([FRONT.x, axle, hub], [FRONT.x, axle, s * FRONT.z], LINE, random, 0.02));
        lines.push(segment([FRONT.x + 0.33, 0.56, s * 0.45], [FRONT.x + 0.11, 0.56, hub], LINE, random));
    }
    return anyOf(lines, random);
};

const swingarm = random => {
    const lines = [];
    for (const s of [-1, 1]) {
        lines.push(segment([1.25, 0.42, s * 0.16], [REAR.x, REAR.r, s * 0.09], LINE, random));
        lines.push(segment([1.45, 0.74, s * 0.14], [REAR.x, REAR.r, s * 0.09], LINE, random));
    }
    lines.push(segment([REAR.x, REAR.r, -0.09], [REAR.x, REAR.r, 0.09], LINE, random, 0.02));
    return anyOf(lines, random);
};

export function buildClassic(count) {
    const random = rng(SEED);
    const wheels = [
        wheelAt(FRONT.x, -FRONT.z, WHEEL.r, random),
        wheelAt(FRONT.x, FRONT.z, WHEEL.r, random),
        wheelAt(REAR.x, REAR.z, REAR.r, random)
    ];
    const next = mix([
        [0.28, fairing(random)],
        [0.13, canopy(random)],
        [0.02, seat(random)],
        [0.23, panel(random)],
        [0.06, struts(random)],
        [0.2, anyOf(wheels, random)],
        [0.055, steering(random)],
        [0.025, swingarm(random)]
    ], random);
    const points = [];
    for (let i = 0; i < count; i++) points.push(next());
    return points;
}
