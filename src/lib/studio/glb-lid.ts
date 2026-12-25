/**
 * Puts an uploaded lid (.glb) on a product's 3D model, giving one .glb whose lid opens with a "LidOpen" animation, the
 * same as the lids of built-in models (model-builder.ts). One file means the lid also shows in Android and iPhone AR,
 * and the product page needs nothing special: its "Open lid" button plays the animation.
 *
 * Lid files come at any size, origin and orientation, so the lid is fitted automatically: laid flat with its knob up,
 * scaled to the rim, centred on the body (not on the body plus handle) and lowered until it touches. Staff can then
 * fine-tune that with a LidPlacement. Runs in the browser.
 */
import type { Animation, Document, Material, Node as GltfNode, Scene } from "@gltf-transform/core";
import { mergeDocuments, prune, unpartition } from "@gltf-transform/functions";
import * as THREE from "three";
import type { LidPlacement } from "@/data/models";
import { gltfIo } from "./glb-io";

export const LID_CLIP = "LidOpen";
export const LID_NODE = "UploadedLid";
/** The product page plays 1.2 s of lid animation (LID_SECONDS in product-model.tsx). */
const LID_SECONDS = 1.2;
const LID_TILT = -0.35;
/** How far the lid rises and slides back, for each metre of its radius. */
const LIFT = 0.7;
const BACK = 0.6;

export const DEFAULT_PLACEMENT: LidPlacement = { size: 100, up: 0, side: 0, front: 0, turn: 0, flip: false, keepOwnLid: false };

/** What staff can check the fit against. Diameters in cm. */
export type LidFit = {
  /** The lid's width as saved in its own file. */
  fileCm: number;
  /** Its width on the product. */
  shownCm: number;
  /** Names of the lid parts the product's own model already had. */
  ownLid: string[];
};

/* ---------- geometry ---------- */

/** World-space triangles, 9 numbers each. */
function triangles(roots: GltfNode[]): Float32Array {
  const parts: Float32Array[] = [];
  const m = new THREE.Matrix4();
  const p = new THREE.Vector3();
  for (const root of roots) {
    root.traverse((node) => {
      const mesh = node.getMesh();
      if (!mesh) return;
      m.fromArray(node.getWorldMatrix());
      for (const prim of mesh.listPrimitives()) {
        const pos = prim.getAttribute("POSITION");
        if (prim.getMode() !== 4 || !pos) continue;
        const el: number[] = [];
        const world = new Float32Array(pos.getCount() * 3);
        for (let i = 0; i < pos.getCount(); i++) p.fromArray(pos.getElement(i, el)).applyMatrix4(m).toArray(world, i * 3);
        const index = prim.getIndices()?.getArray();
        const count = index ? index.length : pos.getCount();
        const out = new Float32Array(count * 3);
        for (let i = 0; i < count; i++) {
          const v = (index ? index[i] : i) * 3;
          out[i * 3] = world[v];
          out[i * 3 + 1] = world[v + 1];
          out[i * 3 + 2] = world[v + 2];
        }
        parts.push(out);
      }
    });
  }
  const all = new Float32Array(parts.reduce((n, a) => n + a.length, 0));
  let at = 0;
  for (const a of parts) {
    all.set(a, at);
    at += a.length;
  }
  return all;
}

function extent(tris: Float32Array) {
  const box = new THREE.Box3();
  const p = new THREE.Vector3();
  for (let i = 0; i < tris.length; i += 3) box.expandByPoint(p.set(tris[i], tris[i + 1], tris[i + 2]));
  return box;
}

/** The model seen from above: for each grid cell the highest and lowest surface (NaN where there is nothing). */
type Plan = { n: number; cell: number; x0: number; z0: number; top: Float32Array; bottom: Float32Array };
const GRID = 360;

function planOf(tris: Float32Array): Plan {
  const box = extent(tris);
  const cell = Math.max(box.max.x - box.min.x, box.max.z - box.min.z) / GRID || 1e-6;
  const n = GRID + 5;
  // Two empty cells around the edge, so distances to "outside" are right.
  const x0 = box.min.x - 2 * cell;
  const z0 = box.min.z - 2 * cell;
  const top = new Float32Array(n * n).fill(NaN);
  const bottom = new Float32Array(n * n).fill(NaN);
  const put = (i: number, j: number, y: number) => {
    const k = j * n + i;
    if (!(top[k] >= y)) top[k] = y;
    if (!(bottom[k] <= y)) bottom[k] = y;
  };
  for (let t = 0; t < tris.length; t += 9) {
    const ax = (tris[t] - x0) / cell, ay = tris[t + 1], az = (tris[t + 2] - z0) / cell;
    const bx = (tris[t + 3] - x0) / cell, by = tris[t + 4], bz = (tris[t + 5] - z0) / cell;
    const cx = (tris[t + 6] - x0) / cell, cy = tris[t + 7], cz = (tris[t + 8] - z0) / cell;
    put(Math.floor(ax), Math.floor(az), ay);
    put(Math.floor(bx), Math.floor(bz), by);
    put(Math.floor(cx), Math.floor(cz), cy);
    const area = (bx - ax) * (cz - az) - (cx - ax) * (bz - az);
    if (Math.abs(area) < 1e-9) continue;
    const i1 = Math.floor(Math.max(ax, bx, cx)), j1 = Math.floor(Math.max(az, bz, cz));
    for (let j = Math.floor(Math.min(az, bz, cz)); j <= j1; j++) {
      for (let i = Math.floor(Math.min(ax, bx, cx)); i <= i1; i++) {
        const px = i + 0.5, pz = j + 0.5;
        const u = ((px - ax) * (cz - az) - (cx - ax) * (pz - az)) / area;
        const v = ((bx - ax) * (pz - az) - (px - ax) * (bz - az)) / area;
        if (u >= 0 && v >= 0 && u + v <= 1) put(i, j, ay + u * (by - ay) + v * (cy - ay));
      }
    }
  }
  return { n, cell, x0, z0, top, bottom };
}

/** Squared distance transform of one row (Felzenszwalb & Huttenlocher). */
function distanceRow(f: Float64Array, n: number, out: Float64Array, v: Int32Array, z: Float64Array) {
  let k = 0;
  v[0] = 0;
  z[0] = -Infinity;
  z[1] = Infinity;
  for (let q = 1; q < n; q++) {
    let s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) {
      k--;
      s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    }
    v[++k] = q;
    z[k] = s;
    z[k + 1] = Infinity;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    out[q] = (q - v[k]) ** 2 + f[v[k]];
  }
}

/**
 * The largest circle that fits inside the outline seen from above. For a pan that is its round body: the handle and
 * the ears of a pot stick out of the circle and don't shift it, unlike the middle of a bounding box.
 */
function bodyCircle({ n, cell, x0, z0, top }: Plan) {
  // Outside is what can be reached from the edge: a steam vent or the hole in a loop handle belongs to the outline.
  const grid = new Float64Array(n * n).fill(1e9);
  const stack = [0];
  grid[0] = 0;
  while (stack.length) {
    const k = stack.pop()!;
    const i = k % n;
    for (const next of [i > 0 ? k - 1 : -1, i < n - 1 ? k + 1 : -1, k - n, k + n]) {
      if (next < 0 || next >= grid.length || grid[next] === 0 || !Number.isNaN(top[next])) continue;
      grid[next] = 0;
      stack.push(next);
    }
  }
  const f = new Float64Array(n), out = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  for (let j = 0; j < n; j++) {
    distanceRow(grid.subarray(j * n, j * n + n), n, out, v, z);
    grid.set(out, j * n);
  }
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) f[j] = grid[j * n + i];
    distanceRow(f, n, out, v, z);
    for (let j = 0; j < n; j++) grid[j * n + i] = out[j];
  }
  let best = 0;
  for (const d of grid) best = Math.max(best, d);
  const r = Math.sqrt(best);
  // A long box has a whole line of best spots: take their middle.
  let sx = 0, sz = 0, count = 0;
  for (let k = 0; k < grid.length; k++) {
    if (Math.sqrt(grid[k]) < r - 0.75) continue;
    sx += k % n;
    sz += Math.floor(k / n);
    count++;
  }
  return { x: x0 + (sx / count + 0.5) * cell, z: z0 + (sz / count + 0.5) * cell, r: (r - 0.5) * cell };
}

const median = (list: number[]) => list.toSorted((a, b) => a - b)[Math.floor(list.length / 2)];
const SECTORS = 72;
const sectorOf = (x: number, z: number) => Math.min(SECTORS - 1, Math.floor(((Math.atan2(z, x) + Math.PI) / (2 * Math.PI)) * SECTORS));

/** Where a lid goes on the vessel: the middle of its body and the radius of its rim. */
function rimOf(plan: Plan) {
  const body = bodyCircle(plan);
  const high = Array.from({ length: SECTORS }, () => ({ y: -Infinity, r: 0 }));
  for (let j = 0; j < plan.n; j++) {
    for (let i = 0; i < plan.n; i++) {
      const y = plan.top[j * plan.n + i];
      const x = plan.x0 + (i + 0.5) * plan.cell - body.x;
      const z = plan.z0 + (j + 0.5) * plan.cell - body.z;
      const r = Math.hypot(x, z);
      if (Number.isNaN(y) || r < body.r * 0.55 || r > body.r * 1.03) continue;
      const s = high[sectorOf(x, z)];
      if (y > s.y) Object.assign(s, { y, r });
    }
  }
  // The median skips the sectors where a handle or a pouring lip is the highest point.
  const seen = high.filter((s) => s.r > 0);
  const radii = seen.map((s) => s.r);
  const crest = radii.length ? median(radii) : body.r;
  // Highest well inside the body: something is on the vessel already, so its outline says more than its top.
  const round = crest > body.r * 0.75 && median(radii.map((r) => Math.abs(r - crest))) < crest * 0.03;
  return { x: body.x, z: body.z, r: round ? Math.min((crest + body.r) / 2, crest * 1.03) : body.r };
}

/** Turns a lid flat (its thinnest side up) with the knob on top. */
function upright(tris: Float32Array) {
  const size = extent(tris).getSize(new THREE.Vector3());
  const q = new THREE.Quaternion();
  const thin = Math.min(size.x, size.y, size.z);
  if (size.y > thin * 1.3) q.setFromEuler(size.x === thin ? new THREE.Euler(0, 0, Math.PI / 2) : new THREE.Euler(-Math.PI / 2, 0, 0));
  const flat = rotated(tris, q);
  const box = extent(flat);
  const mid = box.getCenter(new THREE.Vector3());
  const slice = (box.max.y - box.min.y) * 0.2;
  let high = 0, low = 0;
  for (let i = 0; i < flat.length; i += 3) {
    const r = Math.hypot(flat[i] - mid.x, flat[i + 2] - mid.z);
    if (flat[i + 1] > box.max.y - slice) high = Math.max(high, r);
    if (flat[i + 1] < box.min.y + slice) low = Math.max(low, r);
  }
  // The knob is the narrow end. When that is at the bottom the lid is upside down.
  if (high > low * 1.6) q.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI));
  return q;
}

function rotated(tris: Float32Array, q: THREE.Quaternion) {
  const out = new Float32Array(tris.length);
  const p = new THREE.Vector3();
  for (let i = 0; i < tris.length; i += 3) p.set(tris[i], tris[i + 1], tris[i + 2]).applyQuaternion(q).toArray(out, i);
  return out;
}

/** Height at which the lid, lowered onto the vessel, first touches its rim (the median all around, so bumps don't count). */
function contactHeight(vessel: Plan, at: { x: number; z: number }, lid: Plan, lidBody: { x: number; z: number; r: number }, scale: number) {
  const touch = new Array<number>(SECTORS).fill(-Infinity);
  for (let j = 0; j < lid.n; j++) {
    for (let i = 0; i < lid.n; i++) {
      const y = lid.bottom[j * lid.n + i];
      const x = lid.x0 + (i + 0.5) * lid.cell - lidBody.x;
      const z = lid.z0 + (j + 0.5) * lid.cell - lidBody.z;
      const r = Math.hypot(x, z);
      if (Number.isNaN(y) || r < lidBody.r * 0.6) continue;
      const vi = Math.floor((at.x + x * scale - vessel.x0) / vessel.cell);
      const vj = Math.floor((at.z + z * scale - vessel.z0) / vessel.cell);
      if (vi < 0 || vj < 0 || vi >= vessel.n || vj >= vessel.n) continue;
      const under = vessel.top[vj * vessel.n + vi];
      if (Number.isNaN(under)) continue;
      const s = sectorOf(x, z);
      touch[s] = Math.max(touch[s], under - y * scale);
    }
  }
  const found = touch.filter(Number.isFinite);
  return found.length ? median(found) : 0;
}

/* ---------- the product's own lid ---------- */

const sceneOf = (doc: Document): Scene => {
  const root = doc.getRoot();
  const scene = root.getDefaultScene() ?? root.listScenes()[0];
  if (!scene) throw new Error("That .glb is empty.");
  return scene;
};

/** "GlassLid_240mm" and "Lid" are lids, "Solid" isn't. */
const namedLid = (name: string) => /(^|[^a-z])lid([^a-z]|$)/.test(name.replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase());

const meshCount = (node: GltfNode) => {
  let n = 0;
  node.traverse((x) => void (n += x.getMesh() ? 1 : 0));
  return n;
};

/** The lid a model already has: parts named "lid", or moved by its lid animation. Never the whole model. */
function ownLidParts(doc: Document, animation: string | null): GltfNode[] {
  const roots = sceneOf(doc).listChildren();
  const total = roots.reduce((n, r) => n + meshCount(r), 0);
  const moved = new Set(
    doc
      .getRoot()
      .listAnimations()
      .filter((a) => animation !== null && a.getName() === animation)
      .flatMap((a) => a.listChannels().map((c) => c.getTargetNode())),
  );
  const found: GltfNode[] = [];
  const visit = (node: GltfNode) => {
    const meshes = meshCount(node);
    if (meshes > 0 && meshes < total && (namedLid(node.getName()) || moved.has(node))) found.push(node);
    else node.listChildren().forEach(visit);
  };
  roots.forEach(visit);
  return found;
}

/* ---------- putting it together ---------- */

const GLASS = ["KHR_materials_transmission", "KHR_materials_volume", "KHR_materials_ior"];

/** Glass made with light transmission becomes see-through glass, like the built-in lids: phones' AR viewers know no other kind. */
function plainGlass(material: Material) {
  if (!material.getExtension("KHR_materials_transmission")) return;
  for (const name of GLASS) material.setExtension(name, null);
  material.setAlphaMode("BLEND").setAlpha(0.28).setMetallicFactor(0);
}

const readable = (e: unknown, what: string) =>
  /draco/i.test(String(e))
    ? new Error(`The ${what} is compressed with Draco. Export it again without Draco compression.`)
    : e instanceof Error
      ? e
      : new Error(`The ${what} couldn't be read.`);

export type LidJoiner = {
  ownLid: string[];
  /** Puts the lid on with this placement and writes the .glb. */
  join: (placement: LidPlacement) => Promise<{ glb: ArrayBuffer; fit: LidFit }>;
};

/** Reads both files and measures them once, so changing the placement afterwards is quick. */
export async function lidJoiner(
  baseGlb: ArrayBuffer,
  lidGlb: ArrayBuffer,
  baseLidAnimation: string | null,
  keepOwnLid: boolean,
): Promise<LidJoiner> {
  const io = gltfIo();
  const doc = await io.readBinary(new Uint8Array(baseGlb)).catch((e) => Promise.reject(readable(e, "3D model")));
  const lidDoc = await io.readBinary(new Uint8Array(lidGlb)).catch((e) => Promise.reject(readable(e, "lid")));

  const own = ownLidParts(doc, baseLidAnimation);
  const ownLid = [...new Set(own.map((n) => n.getName() || "Unnamed part"))];
  if (own.length && !keepOwnLid) {
    const gone = new Set<GltfNode | null>();
    for (const part of own) part.traverse((n) => void gone.add(n));
    for (const a of doc.getRoot().listAnimations()) if (a.listChannels().some((c) => gone.has(c.getTargetNode()))) a.dispose();
    for (const n of gone) n?.dispose();
    await doc.transform(prune({ keepLeaves: true, keepAttributes: true, keepSolidTextures: true }));
  }
  // Only one animation may answer to this name: the new lid's.
  for (const a of doc.getRoot().listAnimations()) if (a.getName() === LID_CLIP) a.setName(`${LID_CLIP}Old`);

  const vesselTris = triangles(sceneOf(doc).listChildren());
  const lidRoots = sceneOf(lidDoc).listChildren();
  const lidTris = triangles(lidRoots);
  if (!vesselTris.length) throw new Error("The 3D model has no surfaces to put a lid on.");
  if (!lidTris.length) throw new Error("The lid file has no surfaces.");
  const vessel = planOf(vesselTris);
  const rim = rimOf(vessel);
  const flat = upright(lidTris);

  for (const a of lidDoc.getRoot().listAnimations()) a.dispose();
  for (const m of lidDoc.getRoot().listMaterials()) {
    plainGlass(m);
    // So the colour switch, which goes by material name, never repaints the lid along with the body.
    m.setName(`Lid ${m.getName()}`.trim());
  }
  for (const e of lidDoc.getRoot().listExtensionsUsed()) {
    const unused = GLASS.includes(e.extensionName) && !lidDoc.getRoot().listMaterials().some((m) => m.getExtension(e.extensionName));
    if (unused) e.dispose();
  }
  const map = mergeDocuments(doc, lidDoc);
  const fitNode = doc.createNode("LidFit");
  for (const root of lidRoots) fitNode.addChild(map.get(root) as GltfNode);
  for (const s of lidDoc.getRoot().listScenes()) map.get(s)?.dispose();
  const pivot = doc.createNode(LID_NODE).addChild(fitNode);
  sceneOf(doc).addChild(pivot);
  // Written back uncompressed: Android's and Apple's AR viewers don't read meshopt.
  for (const e of doc.getRoot().listExtensionsUsed()) if (e.extensionName === "EXT_meshopt_compression") e.dispose();
  await doc.transform(unpartition());

  let clip: Animation | null = null;
  const buffer = doc.getRoot().listBuffers()[0] ?? doc.createBuffer();
  const accessor = (type: "SCALAR" | "VEC3" | "VEC4", values: number[]) =>
    doc.createAccessor().setType(type).setArray(new Float32Array(values)).setBuffer(buffer);

  const place = async (p: LidPlacement) => {
    const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), THREE.MathUtils.degToRad(p.turn));
    const flip = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), p.flip ? Math.PI : 0);
    const q = turn.multiply(flip).multiply(flat);
    const turned = rotated(lidTris, q);
    const plan = planOf(turned);
    const body = bodyCircle(plan);
    const scale = (rim.r / body.r) * (p.size / 100);
    const spot = { x: rim.x + p.side / 1000, z: rim.z + p.front / 1000 };
    // The lid turns around its own underside, wherever its file has the origin.
    const under = extent(turned).min.y * scale;
    const rest = [spot.x, contactHeight(vessel, spot, plan, body, scale) + under + p.up / 1000, spot.z] as const;

    fitNode.setRotation([q.x, q.y, q.z, q.w]).setScale([scale, scale, scale]).setTranslation([-body.x * scale, -under, -body.z * scale]);
    pivot.setTranslation([...rest]);

    if (clip) {
      for (const s of clip.listSamplers()) {
        s.getInput()?.dispose();
        s.getOutput()?.dispose();
        s.dispose();
      }
      for (const c of clip.listChannels()) c.dispose();
      clip.dispose();
    }
    const r = body.r * scale;
    const open = new THREE.Quaternion().setFromEuler(new THREE.Euler(LID_TILT, 0, 0));
    clip = doc.createAnimation(LID_CLIP);
    const track = (path: "translation" | "rotation", type: "VEC3" | "VEC4", values: number[]) => {
      const sampler = doc.createAnimationSampler().setInput(accessor("SCALAR", [0, LID_SECONDS])).setOutput(accessor(type, values));
      clip!.addSampler(sampler).addChannel(doc.createAnimationChannel().setTargetNode(pivot).setTargetPath(path).setSampler(sampler));
    };
    track("translation", "VEC3", [...rest, rest[0], rest[1] + LIFT * r, rest[2] - BACK * r]);
    track("rotation", "VEC4", [0, 0, 0, 1, ...open.toArray()]);

    const out = await io.writeBinary(doc);
    const glb = out.buffer.slice(out.byteOffset, out.byteOffset + out.byteLength) as ArrayBuffer;
    return { glb, fit: { fileCm: body.r * 200, shownCm: r * 200, ownLid } };
  };
  // One at a time: each call moves the lid in the same document and then writes it.
  let queue: Promise<unknown> = Promise.resolve();
  const join = (p: LidPlacement) => {
    const next = queue.then(() => place(p));
    queue = next.catch(() => {});
    return next;
  };
  return { ownLid, join };
}
