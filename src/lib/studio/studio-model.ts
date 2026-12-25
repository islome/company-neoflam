/**
 * Saves a product's 3D model from the Studio (browser side): makes the iPhone AR files,
 * uploads the .glb and the AR files straight to Supabase Storage, then records them.
 */
import { createModelUploads, saveModel } from "@/app/[lang]/studio/actions";
import type { LidPlacement, ModelRecipe } from "@/data/models";
import { readLidTerms, type LidTermsInput } from "@/lib/catalog/lid";
import { arGroups, usdzFromGlb, usdzFromRecipe, type ArColor } from "@/lib/studio/usdz";
import { LID_CLIP, lidJoiner } from "@/lib/studio/glb-lid";
import { optimizeGlb, type GlbStats } from "@/lib/studio/glb-optimize";

/** An uploaded lid, already made light enough (see readLid in lid-field.tsx). */
export type LidDraft = { name: string; glb: ArrayBuffer; placement: LidPlacement; terms: LidTermsInput };

export type ModelToSave = {
  slug: string;
  /** The model without the uploaded lid. */
  glb: ArrayBuffer;
  source: "recipe" | "upload";
  /** The recipe (already normalised) for recipe models. */
  recipe: ModelRecipe | null;
  colors: ArColor[];
  paint: string[];
  /** The animation that opens the model's own lid. */
  lidAnimation: string | null;
  /** The lid to put on the model, if the product has an uploaded one. */
  lid: LidDraft | null;
  /** The .glb was saved before, so it is light enough already. */
  saved?: boolean;
};

/** Downloads a file saved earlier. */
export async function fetchGlb(url: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`The saved 3D file couldn't be loaded (${res.status}).`);
  return res.arrayBuffer();
}

async function put(signedUrl: string, blob: Blob, name: string) {
  const body = new FormData();
  body.append("cacheControl", "31536000");
  body.append("", blob, name);
  const res = await fetch(signedUrl, { method: "PUT", body });
  if (!res.ok) throw new Error(`Upload of ${name} failed (${res.status}).`);
}

/** Returns how many AR files were made; `arError` says why there are none when conversion failed. */
export async function uploadModel(input: ModelToSave, step: (text: string) => void = () => {}) {
  const lidTerms = input.lid && readLidTerms(input.lid.terms);
  // Uploaded files are often far too heavy for phones (AR closes right after it opens): slim them down first.
  let m = input;
  let slimmed: { before: GlbStats; after: GlbStats } | null = null;
  if (m.source === "upload" && !m.saved) {
    step("Making the model light enough for phones…");
    try {
      const o = await optimizeGlb(m.glb);
      if (o.changed) {
        m = { ...m, glb: o.glb };
        slimmed = { before: o.before, after: o.after };
      }
    } catch (e) {
      // Keep the file as it is: a heavy model is still better than none.
      console.error("[studio] GLB optimisation failed:", e);
    }
  }

  // What customers see: the model with its lid on.
  let shown = m.glb;
  if (m.lid) {
    step("Putting the lid on…");
    const { join } = await lidJoiner(m.glb, m.lid.glb, m.lidAnimation, m.lid.placement.keepOwnLid);
    shown = (await join(m.lid.placement)).glb;
  }

  step("Making the iPhone AR version…");
  let ar: ArrayBuffer[] = [];
  let arError: string | null = null;
  try {
    ar =
      m.source === "recipe" && m.recipe
        ? await usdzFromRecipe(m.recipe, m.slug, m.lid ? { glb: shown, keepOwnLid: m.lid.placement.keepOwnLid } : undefined)
        : await usdzFromGlb(shown, m.colors, m.paint);
  } catch (e) {
    // The 3D viewer still works; iPhones then convert the model on the fly instead.
    arError = e instanceof Error ? e.message : String(e);
  }

  step("Uploading the 3D model…");
  const slots = await createModelUploads(m.slug, ar.length, !!m.lid);
  if (!slots.ok) throw new Error(slots.error);
  const putGlb = (signedUrl: string, glb: ArrayBuffer) => put(signedUrl, new Blob([glb], { type: "model/gltf-binary" }), `${m.slug}.glb`);
  await putGlb(slots.glb.signedUrl, shown);
  if (m.lid && slots.lid) {
    await Promise.all([putGlb(slots.lid.base.signedUrl, m.glb), putGlb(slots.lid.file.signedUrl, m.lid.glb)]);
  }
  await Promise.all(
    ar.map((file, i) => put(slots.usdz[i].signedUrl, new Blob([file], { type: "model/vnd.usdz+zip" }), `${m.slug}.usdz`)),
  );

  const usdz: Record<string, string> = {};
  arGroups(m.colors, m.paint).forEach((group, i) => {
    const path = slots.usdz[i]?.path;
    if (!path) return;
    if (!group.keys.length) usdz.default = path;
    for (const key of group.keys) usdz[key] = path;
  });

  step("Saving…");
  const saved = await saveModel({
    slug: m.slug,
    path: slots.glb.path,
    source: m.source,
    recipe: m.recipe,
    colors: m.colors,
    paint: m.paint,
    lidAnimation: m.lid ? LID_CLIP : m.lidAnimation,
    lid:
      m.lid && lidTerms && slots.lid
        ? {
            ...lidTerms,
            name: m.lid.name,
            path: slots.lid.file.path,
            base: slots.lid.base.path,
            baseLidAnimation: m.lidAnimation,
            placement: m.lid.placement,
          }
        : null,
    usdz,
  });
  if (!saved.ok) throw new Error(saved.error);
  return { arFiles: ar.length, arError, slimmed };
}
