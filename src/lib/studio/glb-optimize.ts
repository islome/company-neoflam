/**
 * Makes an uploaded .glb light enough for phones before it is saved.
 *
 * Scans and AI generators (Meshy, Tripo, Hunyuan…) often export 500k+ triangles and 4096 px textures: 30 MB+
 * files that take long to download, and need 200 MB+ of GPU memory once opened. Phones then close the AR camera
 * right after it opens (out of memory), and the iPhone AR file made from them is even bigger.
 *
 * Here the mesh is simplified to at most MAX_TRIANGLES (meshoptimizer, weighing normals and texture coordinates), and textures
 * are scaled down to MAX_TEXTURE px. No compression extensions are added: Android's Scene Viewer and the iPhone AR
 * converter read the result as a plain .glb. Runs in the browser (textures are resized with a canvas).
 */
import type { Document } from "@gltf-transform/core";
import { compactPrimitive, dedup, prune, textureCompress, weld } from "@gltf-transform/functions";
import { MeshoptSimplifier } from "meshoptimizer";
import { gltfIo } from "./glb-io";

/** Plenty for cookware on a phone screen; well within what phones render smoothly in AR. */
export const MAX_TRIANGLES = 150_000;
export const MAX_TEXTURE = 2048;

/* Simplification weights, tried on a scanned induction hob (black glass on a white body): with the texture
   coordinates left out, the black edge smeared into white streaks; at 4 it stays crisp. */
const UV_WEIGHT = 4;
const NORMAL_WEIGHT = 0.5;
/** Stop early rather than visibly change the shape (fraction of the model's size). */
const MAX_ERROR = 0.01;

/** Files that use these can't be read or re-written without their codecs: those are left as they are. */
const UNSUPPORTED = ["KHR_draco_mesh_compression", "EXT_meshopt_compression", "KHR_texture_basisu"];

export type GlbStats = { bytes: number; triangles: number; maxTexture: number };
export type OptimizedGlb = { glb: ArrayBuffer; before: GlbStats; after: GlbStats; changed: boolean };

function triangles(doc: Document) {
  let n = 0;
  for (const mesh of doc.getRoot().listMeshes()) {
    for (const prim of mesh.listPrimitives()) {
      if (prim.getMode() !== 4) continue; // triangles only
      const idx = prim.getIndices();
      n += (idx ? idx.getCount() : (prim.getAttribute("POSITION")?.getCount() ?? 0)) / 3;
    }
  }
  return Math.round(n);
}

function maxTexture(doc: Document) {
  return Math.max(0, ...doc.getRoot().listTextures().map((t) => Math.max(...(t.getSize() ?? [0, 0]))));
}

const stats = (doc: Document, bytes: number): GlbStats => ({ bytes, triangles: triangles(doc), maxTexture: maxTexture(doc) });

/**
 * meshoptimizer simplification that also weighs normals and texture coordinates, so edges drawn in the texture
 * (a black glass top meeting a white body, printed labels) stay where they are instead of smearing.
 */
function simplifyTextured(ratio: number) {
  return (doc: Document) => {
    for (const mesh of doc.getRoot().listMeshes()) {
      for (const prim of mesh.listPrimitives()) {
        const indices = prim.getIndices();
        const position = prim.getAttribute("POSITION");
        if (prim.getMode() !== 4 || !indices || !position) continue;
        const positions = position.getArray();
        if (!(positions instanceof Float32Array)) continue;
        const normal = prim.getAttribute("NORMAL")?.getArray();
        const uv = prim.getAttribute("TEXCOORD_0")?.getArray();
        const count = position.getCount();
        const stride = 5;
        const attrs = new Float32Array(count * stride);
        for (let i = 0; i < count; i++) {
          if (normal instanceof Float32Array) attrs.set(normal.subarray(i * 3, i * 3 + 3), i * stride);
          if (uv instanceof Float32Array) attrs.set(uv.subarray(i * 2, i * 2 + 2), i * stride + 3);
        }
        const weights = [NORMAL_WEIGHT, NORMAL_WEIGHT, NORMAL_WEIGHT, UV_WEIGHT, UV_WEIGHT];
        const src = new Uint32Array(indices.getArray()!);
        const target = Math.floor((src.length * ratio) / 3) * 3;
        const [dst] = MeshoptSimplifier.simplifyWithAttributes(
          src, positions, 3, attrs, stride, weights, null, target, MAX_ERROR,
        );
        indices.setArray(new Uint32Array(dst));
        compactPrimitive(prim);
      }
    }
  };
}

/** Limits for a lid, which is loaded on top of the product's own model. */
export const LID_LIMITS = { triangles: 50_000, texture: 1024 };

export async function optimizeGlb(
  buf: ArrayBuffer,
  limits = { triangles: MAX_TRIANGLES, texture: MAX_TEXTURE },
): Promise<OptimizedGlb> {
  const io = gltfIo();
  const doc = await io.readBinary(new Uint8Array(buf));
  const before = stats(doc, buf.byteLength);
  const used = doc.getRoot().listExtensionsUsed().map((e) => e.extensionName);
  const tooHeavy = before.triangles > limits.triangles || before.maxTexture > limits.texture;
  if (!tooHeavy || used.some((e) => UNSUPPORTED.includes(e))) {
    return { glb: buf, before, after: before, changed: false };
  }

  await MeshoptSimplifier.ready;
  await doc.transform(
    dedup(),
    ...(before.triangles > limits.triangles
      ? [
          weld(),
          simplifyTextured(limits.triangles / before.triangles),
        ]
      : []),
    ...(before.maxTexture > limits.texture ? [textureCompress({ resize: [limits.texture, limits.texture] })] : []),
    prune(),
  );

  const out = await io.writeBinary(doc);
  const glb = out.buffer.slice(out.byteOffset, out.byteOffset + out.byteLength) as ArrayBuffer;
  return { glb, before, after: stats(doc, glb.byteLength), changed: true };
}
