import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { deflateSync } from "node:zlib";

const SRC = process.argv[2] || fileURLToPath(new URL("../../models/cruizer-points.bin", import.meta.url));
const OUT = process.argv[3] || "preview";
const buf = readFileSync(SRC);
const count = buf.readUInt32LE(4);
const lo = [0, 1, 2].map(k => buf.readFloatLE(8 + k * 4));
const hi = [0, 1, 2].map(k => buf.readFloatLE(20 + k * 4));
const pts = [];
for (let i = 0; i < count; i++) {
    const p = [0, 1, 2].map(k => lo[k] + (buf.readUInt16LE(40 + i * 6 + k * 2) / 65535) * (hi[k] - lo[k]));
    pts.push({ p, d: buf[40 + count * 6 + i] / 255 });
}

function png(w, h, rgb) {
    const raw = Buffer.alloc((w * 3 + 1) * h);
    for (let y = 0; y < h; y++) {
        raw[y * (w * 3 + 1)] = 0;
        rgb.copy(raw, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3);
    }
    const crcTable = Array.from({ length: 256 }, (_, n) => {
        let c = n;
        for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
        return c >>> 0;
    });
    const crc = b => {
        let c = 0xffffffff;
        for (const x of b) c = crcTable[(c ^ x) & 255] ^ (c >>> 8);
        return (c ^ 0xffffffff) >>> 0;
    };
    const chunk = (type, data) => {
        const len = Buffer.alloc(4);
        len.writeUInt32BE(data.length);
        const td = Buffer.concat([Buffer.from(type), data]);
        const c = Buffer.alloc(4);
        c.writeUInt32BE(crc(td));
        return Buffer.concat([len, td, c]);
    };
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(w, 0);
    ihdr.writeUInt32BE(h, 4);
    ihdr[8] = 8;
    ihdr[9] = 2;
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}

const views = { side: [0, 1], top: [0, 2], front: [2, 1] };
for (const [name, [a, b]] of Object.entries(views)) {
    const W = 1000;
    const scale = (W - 20) / (hi[a] - lo[a]);
    const H = Math.ceil((hi[b] - lo[b]) * scale) + 20;
    const acc = new Float32Array(W * H);
    for (const { p, d } of pts) {
        const x = Math.round(10 + (p[a] - lo[a]) * scale);
        const y = Math.round(H - 10 - (p[b] - lo[b]) * scale);
        acc[y * W + x] += 0.35 - d * 0.2;
    }
    const rgb = Buffer.alloc(W * H * 3);
    for (let i = 0; i < W * H; i++) {
        const v = Math.min(1, acc[i]);
        rgb[i * 3] = 255 * v;
        rgb[i * 3 + 1] = 190 * v;
        rgb[i * 3 + 2] = 40 * v;
    }
    writeFileSync(`${OUT}-${name}.png`, png(W, H, rgb));
}
