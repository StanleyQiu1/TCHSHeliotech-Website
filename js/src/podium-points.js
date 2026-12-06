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

const HEADER = 40;
const sign = value => (value >= 0 ? 1 : -1);

export function decodeFigure(buffer) {
    const view = new DataView(buffer);
    const magic = String.fromCharCode(view.getUint8(0), view.getUint8(1), view.getUint8(2), view.getUint8(3));
    if (magic !== "PFG1") throw new Error("not a figure point file");
    const count = view.getUint32(4, true);
    const lo = [0, 1, 2].map(i => view.getFloat32(8 + i * 4, true));
    const hi = [0, 1, 2].map(i => view.getFloat32(20 + i * 4, true));
    const positions = new Uint16Array(buffer.slice(HEADER, HEADER + count * 6));
    const normals = new Int8Array(buffer, HEADER + count * 6, count * 2);
    const depths = new Uint8Array(buffer, HEADER + count * 8, count);
    return { count, lo, hi, positions, normals, depths };
}

export function normalAt(decoded, i, out = [0, 0, 0]) {
    let x = decoded.normals[i * 2] / 127;
    let y = decoded.normals[i * 2 + 1] / 127;
    const z = 1 - Math.abs(x) - Math.abs(y);
    if (z < 0) {
        const ox = x;
        x = (1 - Math.abs(y)) * sign(ox);
        y = (1 - Math.abs(ox)) * sign(y);
    }
    const l = Math.hypot(x, y, z) || 1;
    out[0] = x / l;
    out[1] = y / l;
    out[2] = z / l;
    return out;
}

export function buildPoints(decoded, { take = decoded.count, expand = 3, seed = 7, spread = 0.0024 } = {}) {
    const random = rng(seed);
    const base = Math.min(take, decoded.count);
    const count = base * expand;
    const position = new Float32Array(count * 3);
    const normal = new Float32Array(count * 3);
    const seeds = new Float32Array(count * 4);
    const meta = new Float32Array(count * 4);
    const { lo, hi } = decoded;
    const n = [0, 0, 0];
    let out = 0;
    for (let i = 0; i < base; i++) {
        normalAt(decoded, i, n);
        const x = lo[0] + (decoded.positions[i * 3] / 65535) * (hi[0] - lo[0]);
        const y = lo[1] + (decoded.positions[i * 3 + 1] / 65535) * (hi[1] - lo[1]);
        const z = lo[2] + (decoded.positions[i * 3 + 2] / 65535) * (hi[2] - lo[2]);
        for (let c = 0; c < expand; c++) {
            let px = x;
            let py = y;
            let pz = z;
            if (c > 0) {
                const jx = random() - 0.5;
                const jy = random() - 0.5;
                const jz = random() - 0.5;
                const along = jx * n[0] + jy * n[1] + jz * n[2];
                px += (jx - along * n[0]) * 2 * spread;
                py += (jy - along * n[1]) * 2 * spread;
                pz += (jz - along * n[2]) * 2 * spread;
            }
            py = Math.max(0, py);
            position[out * 3] = px;
            position[out * 3 + 1] = py;
            position[out * 3 + 2] = pz;
            normal[out * 3] = n[0];
            normal[out * 3 + 1] = n[1];
            normal[out * 3 + 2] = n[2];
            const r = random();
            seeds[out * 4] = random();
            seeds[out * 4 + 1] = random();
            seeds[out * 4 + 2] = random();
            seeds[out * 4 + 3] = random();
            const height = Math.min(1, Math.max(0, py / FIGURE.height));
            meta[out * 4] = Math.min(1, Math.max(0, 0.42 * (1 - height) + 0.58 * random()));
            meta[out * 4 + 1] = 0.75 + 0.6 * r * r;
            meta[out * 4 + 2] = decoded.depths[i] / 255;
            meta[out * 4 + 3] = random();
            out++;
        }
    }
    return { count, position, normal, seed: seeds, meta };
}

export const MOTE_REACH = { x: 0.62, y: 1.7, z: 0.45 };

export function buildMotes(sparks, bokeh, seed = 31) {
    const random = rng(seed);
    const count = sparks + bokeh;
    const position = new Float32Array(count * 3);
    const seeds = new Float32Array(count * 4);
    const mote = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
        const isBokeh = i >= sparks;
        const spreadX = (random() + random() + random() - 1.5) / 1.5;
        position[i * 3] = spreadX * MOTE_REACH.x * 1.25;
        position[i * 3 + 1] = random() * MOTE_REACH.y;
        position[i * 3 + 2] = (random() - 0.5) * 2 * MOTE_REACH.z;
        seeds[i * 4] = random();
        seeds[i * 4 + 1] = random();
        seeds[i * 4 + 2] = random();
        seeds[i * 4 + 3] = random();
        mote[i * 4] = random();
        mote[i * 4 + 1] = isBokeh ? 0.55 + 0.45 * random() : 0.4 + 0.6 * random() * random();
        mote[i * 4 + 2] = isBokeh ? 1 : 0;
        mote[i * 4 + 3] = isBokeh ? 0.5 + 0.5 * random() : 0.35 + 0.65 * random();
    }
    return { count, position, seed: seeds, mote };
}
