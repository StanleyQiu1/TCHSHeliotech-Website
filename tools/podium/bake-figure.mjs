import { writeFileSync } from "node:fs";
import { BOX, SCALE, gradient, sdf } from "./figure-sdf.mjs";

const COUNT = Number(process.argv[2]) || 30000;
const OUT = process.argv[3] || new URL("../../models/podium-figure-points.bin", import.meta.url).pathname;
const SHELL = 0.03;
const SURFACE_SHARE = 0.72;
const LEG_TOP = 0.9;
const LEG_KEEP = 0.6;

const rng = seed => {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
};
const random = rng(20261206);

const points = [];
while (points.length < COUNT) {
    const p = BOX.min.map((lo, i) => lo + random() * (BOX.max[i] - lo));
    const d = sdf(p);
    if (Math.abs(d) > SHELL) continue;
    let q = p;
    for (let i = 0; i < 4; i++) {
        const n = gradient(q);
        const dq = sdf(q);
        q = [q[0] - n[0] * dq, q[1] - n[1] * dq, q[2] - n[2] * dq];
    }
    if (Math.abs(sdf(q)) > 0.0015) continue;
    if (q[1] < LEG_TOP && random() > LEG_KEEP) continue;
    const n = gradient(q);
    const surface = random() < SURFACE_SHARE;
    const depth = surface ? random() * 0.002 : 0.004 + random() * random() * 0.026;
    const at = [q[0] - n[0] * depth, q[1] - n[1] * depth, q[2] - n[2] * depth];
    if (at[1] < 0.0) continue;
    points.push({ at, n, depth: Math.min(1, depth / 0.03) });
}

const lo = [Infinity, Infinity, Infinity];
const hi = [-Infinity, -Infinity, -Infinity];
for (const { at } of points) for (let i = 0; i < 3; i++) {
    lo[i] = Math.min(lo[i], at[i] * SCALE);
    hi[i] = Math.max(hi[i], at[i] * SCALE);
}

const HEADER = 40;
const buffer = Buffer.alloc(HEADER + COUNT * 9);
buffer.write("PFG1", 0, "ascii");
buffer.writeUInt32LE(COUNT, 4);
for (let i = 0; i < 3; i++) {
    buffer.writeFloatLE(lo[i], 8 + i * 4);
    buffer.writeFloatLE(hi[i], 20 + i * 4);
}
buffer.writeUInt32LE(0, 32);
buffer.writeUInt32LE(0, 36);

const positions = HEADER;
const normals = positions + COUNT * 6;
const depths = normals + COUNT * 2;
const oct = n => {
    const l = Math.abs(n[0]) + Math.abs(n[1]) + Math.abs(n[2]);
    let x = n[0] / l;
    let y = n[1] / l;
    if (n[2] < 0) {
        const ox = x;
        x = (1 - Math.abs(y)) * (ox >= 0 ? 1 : -1);
        y = (1 - Math.abs(ox)) * (y >= 0 ? 1 : -1);
    }
    return [Math.round(x * 127), Math.round(y * 127)];
};
points.forEach(({ at, n, depth }, i) => {
    for (let k = 0; k < 3; k++) {
        const t = (at[k] * SCALE - lo[k]) / (hi[k] - lo[k]);
        buffer.writeUInt16LE(Math.round(t * 65535), positions + i * 6 + k * 2);
    }
    const [ox, oy] = oct(n);
    buffer.writeInt8(ox, normals + i * 2);
    buffer.writeInt8(oy, normals + i * 2 + 1);
    buffer.writeUInt8(Math.round(depth * 255), depths + i);
});
writeFileSync(OUT, buffer);
console.log(`${COUNT} points, ${buffer.length} bytes, box ${lo.map(v => v.toFixed(3))} to ${hi.map(v => v.toFixed(3))}`);
