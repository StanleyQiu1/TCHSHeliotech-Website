import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { NodeIO } from "@gltf-transform/core";
import { KHRONOS_EXTENSIONS } from "@gltf-transform/extensions";
import draco3d from "draco3dgltf";
import { MeshoptDecoder } from "meshoptimizer";
import { buildSolid, pack, rng } from "./solid.mjs";

const SOURCE = process.env.CRZ_SOURCE || fileURLToPath(new URL("../../models/Cruizer Chassis Frame-compressed.compressed.glb", import.meta.url));
const OUT = process.argv[2] || fileURLToPath(new URL("../../models/cruizer-points.bin", import.meta.url));
const COUNT = Number(process.argv[3]) || 90000;
const LONG_CELLS = Number(process.argv[4]) || 230;
const SEED = 20261207;

await MeshoptDecoder.ready;
const { EXTMeshoptCompression, KHRDracoMeshCompression } = await import("@gltf-transform/extensions");
const io = new NodeIO()
    .registerExtensions([...KHRONOS_EXTENSIONS, EXTMeshoptCompression, KHRDracoMeshCompression])
    .registerDependencies({
        "draco3d.decoder": await draco3d.createDecoderModule(),
        "meshopt.decoder": MeshoptDecoder
    });

const doc = await io.read(SOURCE);
let count = 0;
for (const node of doc.getRoot().listNodes()) {
    const mesh = node.getMesh();
    if (!mesh) continue;
    for (const prim of mesh.listPrimitives()) {
        const idx = prim.getIndices();
        count += Math.floor((idx ? idx.getCount() : prim.getAttribute("POSITION").getCount()) / 3);
    }
}
const triangles = new Float32Array(count * 9);
let w = 0;
for (const node of doc.getRoot().listNodes()) {
    const mesh = node.getMesh();
    if (!mesh) continue;
    const m = node.getWorldMatrix();
    for (const prim of mesh.listPrimitives()) {
        const pos = prim.getAttribute("POSITION");
        const idx = prim.getIndices();
        const n = Math.floor((idx ? idx.getCount() : pos.getCount()) / 3) * 3;
        const v = [0, 0, 0];
        for (let k = 0; k < n; k++) {
            pos.getElement(idx ? idx.getScalar(k) : k, v);
            triangles[w++] = m[0] * v[0] + m[4] * v[1] + m[8] * v[2] + m[12];
            triangles[w++] = m[1] * v[0] + m[5] * v[1] + m[9] * v[2] + m[13];
            triangles[w++] = m[2] * v[0] + m[6] * v[1] + m[10] * v[2] + m[14];
        }
    }
}

const solid = buildSolid(triangles, LONG_CELLS);
const random = rng(SEED);
const points = solid.sample(COUNT, random);
const { buffer, lo, hi } = pack(points);
writeFileSync(OUT, buffer);
console.log(`${points.length} points, ${buffer.length} bytes, voxels ${solid.filled} (frame ${solid.frame}, skin ${solid.skin}, core ${solid.core}), grid ${solid.dims.join("x")}, pitch ${solid.pitch.toFixed(4)}`);
console.log(`box ${lo.map(v => v.toFixed(3))} to ${hi.map(v => v.toFixed(3))}`);
