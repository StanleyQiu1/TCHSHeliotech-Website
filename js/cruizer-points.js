const HEADER = 40;
const GRID = 48;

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

function readCloud(buffer, take) {
    const view = new DataView(buffer);
    if (buffer.byteLength < HEADER || view.getUint32(0, true) !== 0x315a5243) throw new Error("bad model");
    const total = view.getUint32(4, true);
    if (buffer.byteLength < HEADER + total * 7) throw new Error("short model");
    const count = Math.min(total, take);
    const lo = [0, 1, 2].map(k => view.getFloat32(8 + k * 4, true));
    const hi = [0, 1, 2].map(k => view.getFloat32(20 + k * 4, true));
    const raw = new Uint16Array(buffer, HEADER, total * 3);
    const depth = new Uint8Array(buffer, HEADER + total * 6, total);
    const base = [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2];
    const position = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
        for (let k = 0; k < 3; k++) position[i * 3 + k] = lo[k] + (raw[i * 3 + k] / 65535) * (hi[k] - lo[k]) - base[k];
    }
    return { position, depth, count, lo, hi };
}

function orderOf(cloud) {
    const { position, count } = cloud;
    const lo = [Infinity, Infinity, Infinity];
    const hi = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < count; i++) for (let k = 0; k < 3; k++) {
        lo[k] = Math.min(lo[k], position[i * 3 + k]);
        hi[k] = Math.max(hi[k], position[i * 3 + k]);
    }
    const key = new Float64Array(count);
    for (let i = 0; i < count; i++) {
        const n = k => (position[i * 3 + k] - lo[k]) / (hi[k] - lo[k] || 1);
        key[i] = Math.floor(n(0) * GRID) * 1e6 + Math.floor(n(1) * GRID) * 1e3 + Math.floor(n(2) * 999);
    }
    const order = new Uint32Array(count);
    for (let i = 0; i < count; i++) order[i] = i;
    order.sort((a, b) => key[a] - key[b]);
    return order;
}

export function decode(buffer, take, classicBuffer) {
    const cruizer = readCloud(buffer, take);
    const classic = readCloud(classicBuffer, cruizer.count);
    const count = Math.min(cruizer.count, classic.count);
    cruizer.count = count;
    classic.count = count;
    const from = orderOf(cruizer);
    const to = orderOf(classic);
    const position = new Float32Array(count * 3);
    const target = new Float32Array(count * 4);
    const seed = new Float32Array(count * 4);
    const random = seeded(20261207);
    const xs = cruizer.hi[0] - cruizer.lo[0];
    for (let i = 0; i < count; i++) {
        const a = from[i];
        const b = to[i];
        for (let k = 0; k < 3; k++) {
            position[i * 3 + k] = cruizer.position[a * 3 + k];
            target[i * 4 + k] = classic.position[b * 3 + k];
        }
        target[i * 4 + 3] = classic.depth[b] / 255;
        const x = (cruizer.position[a * 3] - (cruizer.lo[0] - (cruizer.lo[0] + cruizer.hi[0]) / 2)) / xs;
        seed[i * 4] = random();
        seed[i * 4 + 1] = Math.min(1, Math.max(0, x * 0.8 + random() * 0.2));
        seed[i * 4 + 2] = random();
        seed[i * 4 + 3] = cruizer.depth[a] / 255;
    }
    return { position, target, seed, count };
}
