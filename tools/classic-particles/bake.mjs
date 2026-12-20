import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { pack } from "../cruizer-particles/solid.mjs";
import { buildClassic } from "./model.mjs";

const OUT = process.argv[2] || fileURLToPath(new URL("../../models/classic-points.bin", import.meta.url));
const COUNT = Number(process.argv[3]) || 90000;

const points = buildClassic(COUNT);
const { buffer, lo, hi } = pack(points);
writeFileSync(OUT, buffer);
console.log(`${points.length} points, ${buffer.length} bytes`);
console.log(`box ${lo.map(v => v.toFixed(3))} to ${hi.map(v => v.toFixed(3))}`);
