import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const SRC = fileURLToPath(new URL("../../models/cruizer-points.bin", import.meta.url));
const OUT = fileURLToPath(new URL("../../images/cruizer-poster.svg", import.meta.url));
const { BASE_YAW: YAW, PITCH } = await import("../../js/cruizer-choreo.js");
const TAKE = Number(process.argv[2]) || 4200;
const WIDTH = 1000;

const buf = readFileSync(SRC);
const count = buf.readUInt32LE(4);
const lo = [0, 1, 2].map(k => buf.readFloatLE(8 + k * 4));
const hi = [0, 1, 2].map(k => buf.readFloatLE(20 + k * 4));
const mid = [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2];
const cy = Math.cos(YAW);
const sy = Math.sin(YAW);
const cp = Math.cos(PITCH);
const sp = Math.sin(PITCH);

const projected = [];
for (let i = 0; i < Math.min(count, TAKE); i++) {
    const p = [0, 1, 2].map(k => lo[k] + (buf.readUInt16LE(40 + i * 6 + k * 2) / 65535) * (hi[k] - lo[k]) - mid[k]);
    const depth = buf[40 + count * 6 + i] / 255;
    const x = p[0] * cy + p[2] * sy;
    const z = -p[0] * sy + p[2] * cy;
    const y = p[1] * cp - z * sp;
    projected.push({ x, y, depth });
}
const minX = Math.min(...projected.map(p => p.x));
const maxX = Math.max(...projected.map(p => p.x));
const minY = Math.min(...projected.map(p => p.y));
const maxY = Math.max(...projected.map(p => p.y));
const scale = (WIDTH - 12) / (maxX - minX);
const height = Math.ceil((maxY - minY) * scale + 12);

const bright = [];
const dim = [];
for (const { x, y, depth } of projected) {
    const px = (6 + (x - minX) * scale).toFixed(0);
    const py = (height - 6 - (y - minY) * scale).toFixed(0);
    (depth < 0.2 ? bright : dim).push(`M${px} ${py}h0`);
}

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${height}"><path d="${dim.join("")}" fill="none" stroke="#fff" stroke-opacity=".38" stroke-width="5" stroke-linecap="round"/><path d="${bright.join("")}" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/></svg>\n`;
writeFileSync(OUT, svg);
const anchor = {
    aspect: [WIDTH, height],
    span: Number((WIDTH / scale).toFixed(4)),
    seatX: Number(((6 - minX * scale) / WIDTH).toFixed(4)),
    seatY: Number(((height - 6 + minY * scale) / height).toFixed(4))
};
console.log(`${bright.length + dim.length} dots, ${svg.length} bytes, viewBox ${WIDTH}x${height}`);
console.log(`POSTER = ${JSON.stringify(anchor)}`);
