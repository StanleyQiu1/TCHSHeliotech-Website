export const REAL_HEIGHT = 1.75;
export const FIGURE_HEIGHT = 1.38;
export const SCALE = FIGURE_HEIGHT / REAL_HEIGHT;

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = a => Math.sqrt(dot(a, a));

export const smin = (a, b, k) => {
    const h = Math.max(k - Math.abs(a - b), 0) / k;
    return Math.min(a, b) - h * h * k * 0.25;
};

const ellipsoid = (c, r) => p => {
    const q = sub(p, c);
    const k0 = Math.hypot(q[0] / r[0], q[1] / r[1], q[2] / r[2]);
    const k1 = Math.hypot(q[0] / (r[0] * r[0]), q[1] / (r[1] * r[1]), q[2] / (r[2] * r[2]));
    return k1 < 1e-9 ? -Math.min(...r) : (k0 * (k0 - 1)) / k1;
};

const roundCone = (a, b, r1, r2) => {
    const ba = sub(b, a);
    const l2 = dot(ba, ba);
    const rr = r1 - r2;
    const a2 = l2 - rr * rr;
    const il2 = 1 / l2;
    return p => {
        const pa = sub(p, a);
        const y = dot(pa, ba);
        const z = y - l2;
        const x2 = dot(sub([pa[0] * l2, pa[1] * l2, pa[2] * l2], [ba[0] * y, ba[1] * y, ba[2] * y]), sub([pa[0] * l2, pa[1] * l2, pa[2] * l2], [ba[0] * y, ba[1] * y, ba[2] * y]));
        const y2 = y * y * l2;
        const z2 = z * z * l2;
        const k = Math.sign(rr) * rr * rr * x2;
        if (Math.sign(z) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - r2;
        if (Math.sign(y) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - r1;
        return (Math.sqrt(x2 * a2 * il2) + y * rr) * il2 - r1;
    };
};

const mirror = (make) => {
    const left = make(-1);
    const right = make(1);
    return p => Math.min(left(p), right(p));
};

const blend = (parts, k) => p => parts.reduce((acc, part) => (acc === null ? part(p) : smin(acc, part(p), k)), null);

const side = (build) => (s) => build(s);

const head = blend([
    ellipsoid([0, 1.657, 0.006], [0.074, 0.093, 0.09]),
    ellipsoid([0, 1.605, 0.02], [0.058, 0.066, 0.064])
], 0.03);

const neck = roundCone([0, 1.56, 0.004], [0, 1.45, 0], 0.044, 0.058);

const torso = blend([
    ellipsoid([0, 1.33, 0.004], [0.158, 0.15, 0.104]),
    ellipsoid([0, 1.14, 0], [0.122, 0.15, 0.088]),
    ellipsoid([0, 0.99, -0.002], [0.136, 0.11, 0.096]),
    mirror(s => roundCone([s * 0.03, 1.5, -0.004], [s * 0.172, 1.44, 0], 0.04, 0.042)),
    roundCone([0, 1.5, -0.006], [0, 1.4, 0], 0.05, 0.07),
    mirror(s => ellipsoid([s * 0.076, 1.345, 0.046], [0.088, 0.066, 0.05]))
], 0.045);

const arm = s => blend([
    ellipsoid([s * 0.2, 1.42, 0], [0.058, 0.06, 0.056]),
    roundCone([s * 0.205, 1.4, 0], [s * 0.262, 1.13, 0.008], 0.047, 0.036),
    roundCone([s * 0.262, 1.13, 0.008], [s * 0.292, 0.885, 0.03], 0.036, 0.026),
    ellipsoid([s * 0.3, 0.8, 0.04], [0.026, 0.08, 0.034]),
    ellipsoid([s * 0.272, 0.835, 0.056], [0.011, 0.033, 0.014])
], 0.022);

const leg = s => blend([
    roundCone([s * 0.1, 0.93, 0], [s * 0.108, 0.5, 0.01], 0.09, 0.057),
    ellipsoid([s * 0.108, 0.5, 0.012], [0.054, 0.056, 0.056]),
    roundCone([s * 0.108, 0.5, 0.01], [s * 0.104, 0.085, 0], 0.052, 0.034),
    ellipsoid([s * 0.108, 0.36, -0.012], [0.05, 0.1, 0.05]),
    ellipsoid([s * 0.108, 0.04, 0.055], [0.04, 0.04, 0.115]),
    ellipsoid([s * 0.114, 0.026, 0.108], [0.042, 0.026, 0.06])
], 0.024);

const parts = [head, neck, torso, side(arm)(-1), side(arm)(1), side(leg)(-1), side(leg)(1)];

export const sdf = p => {
    let d = parts[0](p);
    for (let i = 1; i < parts.length; i++) d = smin(d, parts[i](p), 0.028);
    return d;
};

export const gradient = (p, e = 0.0007) => {
    const g = [
        sdf([p[0] + e, p[1], p[2]]) - sdf([p[0] - e, p[1], p[2]]),
        sdf([p[0], p[1] + e, p[2]]) - sdf([p[0], p[1] - e, p[2]]),
        sdf([p[0], p[1], p[2] + e]) - sdf([p[0], p[1], p[2] - e])
    ];
    const l = len(g) || 1;
    return [g[0] / l, g[1] / l, g[2] / l];
};

export const BOX = { min: [-0.4, -0.02, -0.17], max: [0.4, 1.78, 0.2] };
