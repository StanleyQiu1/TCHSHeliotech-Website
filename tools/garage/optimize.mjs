import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { dedup, flatten, join, weld, simplify, prune, meshopt, quantize } from '@gltf-transform/functions';
import draco3d from 'draco3dgltf';
import { MeshoptSimplifier, MeshoptEncoder } from 'meshoptimizer';

const [, , input, output, ratioArg, upArg, errorArg] = process.argv;
const ratio = Number(ratioArg || 1);
await MeshoptSimplifier.ready;
await MeshoptEncoder.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({
    'draco3d.decoder': await draco3d.createDecoderModule(),
    'meshopt.encoder': MeshoptEncoder,
  });
const doc = await io.read(input);
const root = doc.getRoot();
const materialOrder = root.listMaterials().map((m) => m.getName());
for (const ext of root.listExtensionsUsed()) {
  if (ext.extensionName === 'KHR_draco_mesh_compression') ext.dispose();
}
if (upArg === 'z-up') {
  const scene = root.listScenes()[0];
  const pivot = doc.createNode('upright').setRotation([-Math.SQRT1_2, 0, 0, Math.SQRT1_2]);
  for (const child of scene.listChildren()) {
    scene.removeChild(child);
    pivot.addChild(child);
  }
  scene.addChild(pivot);
}
for (const mesh of root.listMeshes()) for (const prim of mesh.listPrimitives()) for (const semantic of prim.listSemantics()) if (semantic.startsWith('TEXCOORD')) prim.setAttribute(semantic, null);
await doc.transform(dedup(), flatten(), join({ keepNamed: false }), weld());
if (ratio < 1) await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio, error: Number(errorArg || 0.002) }), weld());
await doc.transform(prune({ propertyTypes: ['node', 'mesh', 'primitive', 'accessor', 'texture'], keepLeaves: false, keepAttributes: false, keepIndices: true, keepSolidTextures: true }));
const after = root.listMaterials().map((m) => m.getName());
if (JSON.stringify(materialOrder) !== JSON.stringify(after)) throw new Error('material order changed');
await doc.transform(quantize(), meshopt({ encoder: MeshoptEncoder, level: 'high' }));
await io.write(output, doc);
let tris = 0;
for (const mesh of root.listMeshes()) for (const prim of mesh.listPrimitives()) tris += prim.getIndices().getCount() / 3;
console.log(output, 'materials', after.length, 'of', materialOrder.length, 'meshes', root.listMeshes().length, 'tris', tris);
