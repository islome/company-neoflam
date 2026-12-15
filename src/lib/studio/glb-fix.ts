/**
 * Two fixes for uploaded .glb files, which AI generators (Meshy, Tripo, Hunyuan…) and some scanners get wrong:
 *
 * - Size: they save models at an arbitrary "1 unit" size, so a 24 cm pan arrives 1 m long and AR shows it a
 *   metre wide. `fixGlb` scales the whole scene so its longest side matches the real product.
 * - Metal: glTF counts a material with no `metallicFactor` as fully metallic, and metal shows almost none of its
 *   own colour, so cream ceramic and light wood render dark and muddy. `fixGlb` makes such materials non-metallic.
 *
 * Runs in the browser on the raw bytes: only the JSON part of the file changes; meshes and textures are kept.
 */

type Vec3 = [number, number, number];
type Mat4 = number[]; // column-major, like glTF

type GltfNode = {
  name?: string;
  children?: number[];
  mesh?: number;
  matrix?: Mat4;
  translation?: Vec3;
  rotation?: [number, number, number, number];
  scale?: Vec3;
};
type Gltf = {
  scene?: number;
  scenes?: { nodes?: number[] }[];
  nodes?: GltfNode[];
  meshes?: { primitives: { attributes: Record<string, number> }[] }[];
  accessors?: { min?: number[]; max?: number[]; normalized?: boolean; componentType?: number }[];
  materials?: {
    pbrMetallicRoughness?: { metallicFactor?: number; metallicRoughnessTexture?: unknown } & Record<string, unknown>;
  }[];
};

export type GlbFixes = {
  /** Real longest side of the product in cm; null keeps the file's size. */
  longestCm: number | null;
  /** Make materials that default to metal non-metallic. */
  notMetal: boolean;
};

export type GlbAnalysis = {
  /** Size of the model as saved in the file, in cm (x, y, z). */
  sizeCm: Vec3;
  /** Materials that will render as metal only because the file doesn't say otherwise. */
  defaultMetal: number;
};

const GLB_MAGIC = 0x46546c67;
const JSON_CHUNK = 0x4e4f534a;

function split(buf: ArrayBuffer) {
  const view = new DataView(buf);
  if (buf.byteLength < 20 || view.getUint32(0, true) !== GLB_MAGIC) throw new Error("That file isn't a .glb (binary glTF).");
  const jsonLength = view.getUint32(12, true);
  if (view.getUint32(16, true) !== JSON_CHUNK) throw new Error("That .glb has no JSON part.");
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, jsonLength))) as Gltf;
  return { json, rest: new Uint8Array(buf, 20 + jsonLength) };
}

function join(json: Gltf, rest: Uint8Array): ArrayBuffer {
  let text = new TextEncoder().encode(JSON.stringify(json));
  const pad = (4 - (text.length % 4)) % 4;
  if (pad) {
    const padded = new Uint8Array(text.length + pad).fill(0x20);
    padded.set(text);
    text = padded;
  }
  const out = new Uint8Array(20 + text.length + rest.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, GLB_MAGIC, true);
  view.setUint32(4, 2, true);
  view.setUint32(8, out.length, true);
  view.setUint32(12, text.length, true);
  view.setUint32(16, JSON_CHUNK, true);
  out.set(text, 20);
  out.set(rest, 20 + text.length);
  return out.buffer;
}

const IDENTITY: Mat4 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

function multiply(a: Mat4, b: Mat4): Mat4 {
  const out = new Array<number>(16).fill(0);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) out[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return out;
}

function local(node: GltfNode): Mat4 {
  if (node.matrix) return node.matrix;
  const [tx, ty, tz] = node.translation ?? [0, 0, 0];
  const [x, y, z, w] = node.rotation ?? [0, 0, 0, 1];
  const [sx, sy, sz] = node.scale ?? [1, 1, 1];
  return [
    (1 - 2 * (y * y + z * z)) * sx, 2 * (x * y + z * w) * sx, 2 * (x * z - y * w) * sx, 0,
    2 * (x * y - z * w) * sy, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z + x * w) * sy, 0,
    2 * (x * z + y * w) * sz, 2 * (y * z - x * w) * sz, (1 - 2 * (x * x + y * y)) * sz, 0,
    tx, ty, tz, 1,
  ];
}

/** Largest stored value of a normalized integer accessor, to turn its min/max into real numbers. */
const NORMALIZED_MAX: Record<number, number> = { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 };

function bounds(json: Gltf): { min: Vec3; max: Vec3 } | null {
  const min: Vec3 = [Infinity, Infinity, Infinity];
  const max: Vec3 = [-Infinity, -Infinity, -Infinity];
  const visit = (index: number, parent: Mat4, depth: number) => {
    const node = json.nodes?.[index];
    if (!node || depth > 64) return;
    const world = multiply(parent, local(node));
    for (const prim of node.mesh != null ? (json.meshes?.[node.mesh]?.primitives ?? []) : []) {
      const acc = json.accessors?.[prim.attributes.POSITION];
      if (!acc?.min || !acc.max) continue;
      const k = acc.normalized ? (NORMALIZED_MAX[acc.componentType ?? 0] ?? 1) : 1;
      const lo = acc.min.map((v) => v / k);
      const hi = acc.max.map((v) => v / k);
      // Transform the 8 corners of the mesh's box into world space.
      for (let i = 0; i < 8; i++) {
        const p = [i & 1 ? hi[0] : lo[0], i & 2 ? hi[1] : lo[1], i & 4 ? hi[2] : lo[2]];
        for (let a = 0; a < 3; a++) {
          const v = world[a] * p[0] + world[4 + a] * p[1] + world[8 + a] * p[2] + world[12 + a];
          min[a] = Math.min(min[a], v);
          max[a] = Math.max(max[a], v);
        }
      }
    }
    for (const child of node.children ?? []) visit(child, world, depth + 1);
  };
  for (const root of json.scenes?.[json.scene ?? 0]?.nodes ?? []) visit(root, IDENTITY, 0);
  return Number.isFinite(min[0]) ? { min, max } : null;
}

const defaultMetal = (json: Gltf) =>
  (json.materials ?? []).filter(
    (m) => m.pbrMetallicRoughness?.metallicFactor === undefined && !m.pbrMetallicRoughness?.metallicRoughnessTexture,
  ).length;

export function analyseGlb(buf: ArrayBuffer): GlbAnalysis {
  const { json } = split(buf);
  const box = bounds(json);
  const sizeCm = (box ? box.max.map((v, i) => (v - box.min[i]) * 100) : [0, 0, 0]) as Vec3;
  return { sizeCm, defaultMetal: defaultMetal(json) };
}

/** Longest side, in cm, as saved in the file. */
export const longestSide = (a: GlbAnalysis) => Math.max(...a.sizeCm);

/** Longest sides outside this range (cm) can't be a Neoflam product (a 28 cm wok with its handle is about 50 cm), so the file's size is almost surely made up. */
export const PLAUSIBLE_CM = { min: 3, max: 75 };

/** Applies the fixes; returns the original bytes when there is nothing to change. */
export function fixGlb(buf: ArrayBuffer, fixes: GlbFixes): ArrayBuffer {
  const { json, rest } = split(buf);
  let changed = false;

  if (fixes.notMetal) {
    for (const m of json.materials ?? []) {
      const pbr = (m.pbrMetallicRoughness ??= {});
      if (pbr.metallicFactor === undefined && !pbr.metallicRoughnessTexture) {
        pbr.metallicFactor = 0;
        changed = true;
      }
    }
  }

  const box = fixes.longestCm ? bounds(json) : null;
  if (box && fixes.longestCm) {
    const longestM = Math.max(...box.max.map((v, i) => v - box.min[i]));
    const s = fixes.longestCm / 100 / longestM;
    if (Number.isFinite(s) && s > 0 && Math.abs(s - 1) > 0.001) {
      // A new root node scales everything under it; animations and node indices stay valid.
      const scene = json.scenes?.[json.scene ?? 0];
      if (scene) {
        json.nodes ??= [];
        json.nodes.push({ name: "RealSize", scale: [s, s, s], children: scene.nodes ?? [] });
        scene.nodes = [json.nodes.length - 1];
        changed = true;
      }
    }
  }

  return changed ? join(json, rest) : buf;
}
