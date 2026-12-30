// Usage: node tools/shrink_models.mjs <out folder> <name=path.glb> ...
// Reduces a heavy .glb to about 40,000 triangles with 1K WebP textures.
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { weld, simplify, textureCompress, quantize, dedup, prune, normals } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer'; import sharp from 'sharp'; import fs from 'fs';
const [out, ...items] = process.argv.slice(2), io = new NodeIO().registerExtensions(ALL_EXTENSIONS); await MeshoptSimplifier.ready;
for (const it of items) {
  const [name, file] = it.split(/=(.*)/s), d = await io.read(file), tris = () => d.getRoot().listMeshes().flatMap(m => m.listPrimitives()).reduce((a, p) => a + p.getIndices().getCount() / 3, 0);
  const a = tris(); await d.transform(dedup(), weld(), simplify({ simplifier: MeshoptSimplifier, ratio: 40000 / a, error: .02 }), textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [1024, 1024], quality: 82 }), prune(), quantize({ quantizePosition: 14 }));
  await io.write(`${out}/${name}.glb`, d); console.log(name, a, '->', tris(), (fs.statSync(`${out}/${name}.glb`).size / 1024 | 0) + ' KB');
}
