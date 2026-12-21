import { even, rng } from "../cruizer-particles/solid.mjs";

export const SEED = 20261221;

export const DIM = {
    shift: 1.75,
    tub: { nose: 0.06, end: 1.05, width: 0.5, widthReach: 0.72, taper: 0.45, belly: 0.42, split: 0.6, tuck: 0.12, flat: 0.5, floor: 0.16, floorReach: 0.35, tip: 0.3, deck: 0.42, deckReach: 0.15, sill: 0.66 },
    canopy: { start: 0.15, peak: 0.88, end: 1.13, top: 0.9, width: 0.42, widthReach: 0.6, bulge: 0.5 },
    body: { open: 1.5, start: 1.05, end: 3.3, floor: 0.13, roof: 1.02, width: 0.38, archEnd: 1.32, taper: 2.6, tail: 0.22, tailTop: 0.8, tailFloor: 0.4, tailFrom: 2.92, lean: 0.3 },
    panel: { start: 0.92, end: 3.72, y: 1.06, thick: 0.03, half: 0.66, cols: 18, rows: 5 },
    wheel: { r: 0.254, tube: 0.022, rim: 0.228, spokes: 28 },
    front: { u: 1.0, s: 0.71 },
    rear: { u: 2.45, well: 0.31 }
};

const LINE = 0.02;
const EDGE = 0.1;
const SKIN = 0.42;
const GLASS = 0.5;
const SHADE = 0.68;

const smooth = t => {
    const c = Math.min(1, Math.max(0, t));
    return c * c * (3 - 2 * c);
};
const lerp = (a, b, t) => a + (b - a) * t;
const jitter = (random, amount) => (random() - 0.5) * amount;
const at = (u, h, s) => [u - DIM.shift, h, s];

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

const segment = (a, b, depth, random, spread = 0.01) => () => {
    const t = random();
    return {
        at: at(lerp(a[0], b[0], t) + jitter(random, spread), lerp(a[1], b[1], t) + jitter(random, spread), lerp(a[2], b[2], t) + jitter(random, spread)),
        depth
    };
};

const anyOf = (makers, random) => () => makers[random() * makers.length | 0]();

const T = DIM.tub;
const from = (u, reach) => Math.min(1, Math.max(0, u - T.nose) / (reach - T.nose));
export const tubHalf = u => T.width * Math.pow(from(u, T.widthReach), T.taper);
export const tubFloor = u => T.tip - (T.tip - T.floor) * Math.sqrt(from(u, T.floorReach));
export const tubSill = u => (u < T.deckReach ? T.tip + (T.deck - T.tip) * Math.sqrt(from(u, T.deckReach)) : lerp(T.deck, T.sill, (u - T.deckReach) / (T.end - T.deckReach)));

const tubPoint = (u, a) => {
    const w = tubHalf(u);
    const top = tubSill(u);
    const depth = top - tubFloor(u);
    const belly = tubFloor(u) + T.belly * depth;
    const k = Math.min(1, Math.abs(a));
    const side = a < 0 ? -1 : 1;
    if (k <= T.split) {
        const phi = (k / T.split) * (Math.PI / 2);
        return [u, belly - T.belly * depth * Math.pow(Math.cos(phi), T.flat), side * w * Math.pow(Math.sin(phi), T.flat)];
    }
    const t = (k - T.split) / (1 - T.split);
    return [u, belly + t * (top - belly), side * w * (1 - T.tuck * t * t)];
};

const tub = random => {
    const cells = 400;
    const area = [];
    for (let i = 0; i < cells; i++) {
        const u = T.nose + ((i + 0.5) / cells) * (T.end - T.nose);
        area.push(0.2 + tubHalf(u) + (tubSill(u) - tubFloor(u)));
    }
    const along = weighted(area, random);
    const uOf = () => T.nose + ((along() + random()) / cells) * (T.end - T.nose);
    const skin = () => {
        const p = tubPoint(uOf(), random() * 2 - 1);
        return { at: at(...p), depth: SKIN };
    };
    const sill = () => {
        const u = uOf();
        const p = tubPoint(u, random() < 0.5 ? 1 : -1);
        return { at: at(p[0], p[1] + jitter(random, 0.01), p[2]), depth: LINE };
    };
    const chine = () => {
        const p = tubPoint(uOf(), (random() < 0.5 ? 1 : -1) * T.split);
        return { at: at(...p), depth: EDGE };
    };
    const keel = () => {
        const p = tubPoint(uOf(), jitter(random, 0.06));
        return { at: at(...p), depth: EDGE };
    };
    const rings = [0.14, 0.26, 0.44, 0.66, 0.88];
    const ring = () => {
        const u = rings[random() * rings.length | 0];
        return { at: at(...tubPoint(u, random() * 2 - 1)), depth: EDGE };
    };
    const tip = () => {
        const u = T.nose + random() * 0.06;
        return { at: at(...tubPoint(u, random() * 2 - 1)), depth: LINE };
    };
    return mix([[0.56, skin], [0.17, sill], [0.08, chine], [0.04, keel], [0.1, ring], [0.05, tip]], random);
};

const C = DIM.canopy;
export const canopyHalf = u => Math.min(tubHalf(u) * (1 - T.tuck) - 0.02, C.width * Math.sqrt(Math.max(0, 1 - (1 - Math.min(1, (u - C.start) / C.widthReach)) ** 2)));
export const canopyTop = u => {
    if (u <= C.peak) return lerp(tubSill(u), C.top, Math.sin((Math.PI / 2) * Math.min(1, Math.max(0, (u - C.start) / (C.peak - C.start)))) ** 0.8);
    return lerp(C.top, C.top - 0.04, (u - C.peak) / (C.end - C.peak));
};

const canopyPoint = (u, phi) => {
    const w = canopyHalf(u);
    const base = Math.min(tubSill(u), DIM.tub.sill);
    const rise = canopyTop(u) - base;
    return [u, base + rise * Math.pow(Math.sin(phi), 0.7), w * Math.sign(Math.cos(phi)) * Math.pow(Math.abs(Math.cos(phi)), C.bulge)];
};

const canopy = random => {
    const uOf = () => C.start + 0.01 + random() * (C.end - C.start - 0.01);
    const glass = () => ({ at: at(...canopyPoint(uOf(), random() * Math.PI)), depth: GLASS });
    const rim = () => ({ at: at(...canopyPoint(uOf(), random() < 0.5 ? 0.02 : Math.PI - 0.02)), depth: LINE });
    const ridge = () => ({ at: at(...canopyPoint(uOf(), Math.PI / 2 + jitter(random, 0.05))), depth: EDGE });
    const back = () => ({ at: at(...canopyPoint(C.end - 0.01, random() * Math.PI)), depth: LINE });
    return mix([[0.5, glass], [0.28, rim], [0.08, ridge], [0.14, back]], random);
};

const B = DIM.body;
export const bodyHalf = u => (u >= B.end ? B.tail : u <= B.taper ? B.width : lerp(B.width, B.tail, smooth((u - B.taper) / (B.end - B.taper))));
export const bodyRoof = u => {
    u = Math.min(u, B.end - 0.001);
    if (u < B.archEnd) return lerp(DIM.tub.sill, B.roof, Math.sin((Math.PI / 2) * ((u - B.start) / (B.archEnd - B.start))));
    if (u > B.tailFrom) return lerp(B.roof, B.tailTop, smooth((u - B.tailFrom) / (B.end - B.tailFrom)) ** 0.8);
    return B.roof;
};
export const bodyFloor = u => (u = Math.min(u, B.end - 0.001), u > B.tailFrom + 0.03 ? lerp(B.floor, B.tailFloor, smooth((u - B.tailFrom - 0.03) / (B.end - B.tailFrom - 0.03)) ** 1.4) : B.floor);

export const tailAt = h => {
    const floor = bodyFloor(B.end);
    const roof = bodyRoof(B.end);
    return B.end + B.lean * (1 - Math.min(1, Math.max(0, (h - floor) / (roof - floor))));
};

const inWell = (u, h) => Math.hypot(u - DIM.rear.u, h - DIM.wheel.r) < DIM.rear.well;

const body = random => {
    const cells = 300;
    const span = B.end + B.lean - B.start;
    const area = [];
    for (let i = 0; i < cells; i++) {
        const u = B.start + ((i + 0.5) / cells) * span;
        area.push(2 * (bodyRoof(u) - bodyFloor(u)) + bodyHalf(u));
    }
    const along = weighted(area, random);
    const uOf = () => B.start + ((along() + random()) / cells) * span;
    const side = () => {
        for (;;) {
            const u = uOf();
            const h = lerp(bodyFloor(u), bodyRoof(u), random());
            if (inWell(u, h) || (u < B.open && h > T.sill) || u > tailAt(h)) continue;
            return { at: at(u, h, (random() < 0.5 ? 1 : -1) * bodyHalf(u)), depth: SKIN };
        }
    };
    const roofU = () => {
        for (;;) {
            const u = uOf();
            if (u >= B.open && u <= B.end) return u;
        }
    };
    const plate = y => () => {
        const u = y === "roof" ? roofU() : uOf();
        const h = y === "roof" ? bodyRoof(u) : bodyFloor(u);
        return { at: at(u, h, (random() * 2 - 1) * bodyHalf(u)), depth: SHADE };
    };
    const edge = which => () => {
        const u = which === "roof" ? roofU() : uOf();
        const h = which === "roof" ? bodyRoof(u) : bodyFloor(u);
        return { at: at(u, h + jitter(random, 0.01), (random() < 0.5 ? 1 : -1) * bodyHalf(u)), depth: LINE };
    };
    const tailFace = () => {
        const h = lerp(bodyFloor(B.end - 0.001), bodyRoof(B.end - 0.001), random());
        return { at: at(tailAt(h), h, (random() * 2 - 1) * B.tail), depth: EDGE };
    };
    const tailEdge = () => {
        const h = lerp(bodyFloor(B.end - 0.001), bodyRoof(B.end - 0.001), random());
        return { at: at(tailAt(h), h, (random() < 0.5 ? 1 : -1) * B.tail), depth: LINE };
    };
    const well = () => {
        const a = random() * Math.PI;
        const u = DIM.rear.u + Math.cos(a) * DIM.rear.well;
        const h = DIM.wheel.r + Math.sin(a) * DIM.rear.well;
        return { at: at(u, h, (random() < 0.5 ? 1 : -1) * bodyHalf(u)), depth: LINE };
    };
    const front = () => {
        if (random() < 0.5) return { at: at(B.open, B.roof, (random() * 2 - 1) * bodyHalf(B.open)), depth: LINE };
        return { at: at(B.open, lerp(T.sill, B.roof, random()), (random() < 0.5 ? 1 : -1) * bodyHalf(B.open)), depth: LINE };
    };
    const sill = () => {
        const u = B.start + random() * (B.open - B.start);
        return { at: at(u, T.sill, (random() < 0.5 ? 1 : -1) * bodyHalf(u)), depth: LINE };
    };
    return mix([[0.48, side], [0.05, plate("roof")], [0.04, plate("floor")], [0.15, edge("roof")], [0.1, edge("floor")], [0.06, tailFace], [0.05, tailEdge], [0.04, well], [0.03, front], [0.02, sill]], random);
};

const P = DIM.panel;
const panel = random => {
    const len = P.end - P.start;
    const top = P.y + P.thick;
    const across = () => (random() * 2 - 1) * P.half;
    const fill = () => ({ at: at(P.start + random() * len, top, across()), depth: SKIN });
    const cols = () => ({ at: at(P.start + ((random() * (P.cols + 1) | 0) / P.cols) * len, top, across()), depth: EDGE });
    const rows = () => ({ at: at(P.start + random() * len, top, ((random() * (P.rows + 1) | 0) / P.rows * 2 - 1) * P.half), depth: EDGE });
    const edge = () => {
        const side = random() * 4 | 0;
        const t = random();
        const y = P.y + random() * P.thick;
        if (side < 2) return { at: at(P.start + t * len, y, side ? P.half : -P.half), depth: 0 };
        return { at: at(side === 2 ? P.start : P.end, y, (t * 2 - 1) * P.half), depth: 0 };
    };
    const under = () => ({ at: at(P.start + random() * len, P.y, across()), depth: SHADE });
    return mix([[0.3, fill], [0.2, cols], [0.14, rows], [0.28, edge], [0.08, under]], random);
};

const mounts = random => {
    const lines = [];
    for (const s of [-1, 1]) {
        lines.push(segment([1.4, B.roof, s * 0.36], [1.4, P.y, s * 0.36], LINE, random));
        lines.push(segment([2.9, B.roof, s * 0.3], [2.9, P.y, s * 0.3], LINE, random));
        lines.push(segment([1.4, P.y - 0.005, s * 0.36], [2.9, P.y - 0.005, s * 0.3], EDGE, random));
    }
    return anyOf(lines, random);
};

const W = DIM.wheel;
const wheelAt = (u, s, random) => {
    const tire = () => {
        const a = random() * Math.PI * 2;
        const b = random() * Math.PI * 2;
        const rr = W.r - W.tube + Math.cos(b) * W.tube;
        return { at: at(u + Math.cos(a) * rr, W.r + Math.sin(a) * rr, s + Math.sin(b) * W.tube), depth: 0 };
    };
    const rim = () => {
        const a = random() * Math.PI * 2;
        return { at: at(u + Math.cos(a) * W.rim, W.r + Math.sin(a) * W.rim, s + jitter(random, 0.02)), depth: EDGE };
    };
    const spoke = () => {
        const k = random() * W.spokes | 0;
        const a = (k / W.spokes) * Math.PI * 2;
        const t = 0.12 + random() * 0.86;
        const side = k % 2 ? 1 : -1;
        return { at: at(u + Math.cos(a) * W.rim * t, W.r + Math.sin(a) * W.rim * t, s + side * 0.03 * (1 - t)), depth: 0.22 };
    };
    const hub = () => {
        const a = random() * Math.PI * 2;
        const rr = Math.sqrt(random()) * 0.04;
        return { at: at(u + Math.cos(a) * rr, W.r + Math.sin(a) * rr, s + jitter(random, 0.08)), depth: 0 };
    };
    return mix([[0.46, tire], [0.16, rim], [0.3, spoke], [0.08, hub]], random);
};

const arms = random => {
    const lines = [];
    const F = DIM.front;
    for (const s of [-1, 1]) {
        const hub = [F.u, W.r, s * (F.s - 0.06)];
        lines.push(segment([F.u - 0.22, 0.2, s * 0.44], [F.u, 0.2, s * (F.s - 0.06)], LINE, random));
        lines.push(segment([F.u + 0.2, 0.2, s * 0.44], [F.u, 0.2, s * (F.s - 0.06)], LINE, random));
        lines.push(segment([F.u - 0.18, 0.33, s * 0.45], [F.u, 0.31, s * (F.s - 0.06)], LINE, random));
        lines.push(segment([F.u + 0.16, 0.33, s * 0.45], [F.u, 0.31, s * (F.s - 0.06)], LINE, random));
        lines.push(segment([F.u, 0.18, s * (F.s - 0.06)], [F.u, 0.34, s * (F.s - 0.06)], LINE, random));
        lines.push(segment(hub, [F.u, W.r, s * F.s], LINE, random));
    }
    return anyOf(lines, random);
};

const cockpit = random => {
    const hoop = () => {
        const a = random() * Math.PI;
        return { at: at(1.32, DIM.tub.sill - 0.05 + Math.sin(a) * 0.38, Math.cos(a) * 0.34), depth: EDGE };
    };
    const seat = () => {
        const t = random();
        return { at: at(0.98 + t * 0.12, 0.2 + t * 0.62, (random() * 2 - 1) * 0.22), depth: SHADE };
    };
    const wheelRing = () => {
        const a = random() * Math.PI * 2;
        return { at: at(0.55, 0.62 + Math.sin(a) * 0.09, Math.cos(a) * 0.12), depth: EDGE };
    };
    return mix([[0.45, hoop], [0.4, seat], [0.15, wheelRing]], random);
};

export const OVERSAMPLE = 4;

export function buildClassic(count) {
    const random = rng(SEED);
    const F = DIM.front;
    const parts = [
        [0.2, tub(random)],
        [0.08, canopy(random)],
        [0.24, body(random)],
        [0.28, panel(random)],
        [0.02, mounts(random)],
        [0.045, wheelAt(F.u, F.s, random)],
        [0.045, wheelAt(F.u, -F.s, random)],
        [0.035, wheelAt(DIM.rear.u, 0, random)],
        [0.03, arms(random)],
        [0.02, cockpit(random)]
    ];
    const pick = weighted(parts.map(part => part[0]), random);
    const groups = new Map();
    for (let i = 0; i < count * OVERSAMPLE; i++) {
        const p = pick();
        const point = parts[p][1]();
        const key = `${p}:${point.depth}`;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(point);
    }
    const points = [];
    for (const group of groups.values()) {
        const n = Math.round(group.length / OVERSAMPLE);
        const xyz = new Float32Array(group.length * 3);
        group.forEach((point, k) => xyz.set(point.at, k * 3));
        for (const k of even(xyz, n, 0.5)) points.push(group[k]);
    }
    while (points.length > count) points.pop();
    while (points.length < count) points.push(parts[pick()][1]());
    for (let i = points.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [points[i], points[j]] = [points[j], points[i]];
    }
    return points;
}
