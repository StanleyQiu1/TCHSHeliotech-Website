import { NodeIO, PropertyType } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, flatten, join, weld, simplify, prune, draco } from "@gltf-transform/functions";
import draco3d from "draco3dgltf";
import { MeshoptSimplifier } from "meshoptimizer";

const [, , input, output, error = "0.0002"] = process.argv;
await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  "draco3d.decoder": await draco3d.createDecoderModule(),
  "draco3d.encoder": await draco3d.createEncoderModule(),
});
const doc = await io.read(input);
const triangles = () => doc.getRoot().listMeshes().flatMap(mesh => mesh.listPrimitives()).reduce((sum, prim) => sum + prim.getIndices().getCount() / 3, 0);
const materials = () => doc.getRoot().listMaterials().map(material => material.getName()).join();
const before = triangles();
const order = materials();
await doc.transform(
  dedup({ propertyTypes: [PropertyType.ACCESSOR, PropertyType.MESH] }),
  flatten(),
  join({ keepNamed: false }),
  weld(),
  simplify({ simplifier: MeshoptSimplifier, ratio: 0, error: Number(error) }),
  prune({ propertyTypes: [PropertyType.NODE, PropertyType.MESH, PropertyType.PRIMITIVE, PropertyType.ACCESSOR], keepAttributes: false }),
  draco({ method: "edgebreaker", encodeSpeed: 0, decodeSpeed: 5, quantizePosition: 14, quantizeNormal: 10 }),
);
if (materials() !== order) throw new Error("material order changed");
await io.write(output, doc);
console.log(output, "triangles", before, "->", triangles(), "meshes", doc.getRoot().listMeshes().length);
