import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { LidPlacement, ModelRecipe, StoredModel } from "@/data/models";
import { getSupabaseAdmin } from "@/lib/supabase/server";

export const MODELS_TAG = "product-models";
export const MODELS_BUCKET = "models";

type ModelRow = {
  slug: string;
  source: "recipe" | "upload";
  url: string;
  recipe: ModelRecipe | null;
  colors: StoredModel["colors"];
  paint: string[];
  lid_animation: string | null;
  usdz: Record<string, string> | null;
  updated_at: string;
  /** Missing until the migration that adds the column is applied. */
  lid?: {
    name: string;
    path: string;
    base: string;
    baseLidAnimation: string | null;
    placement: LidPlacement;
    sizeCm?: number;
    price?: number | null;
  } | null;
};

/** Every product's 3D model, by slug, as saved in the Studio (Supabase). */
export async function getProductModels(): Promise<Record<string, StoredModel>> {
  "use cache";
  cacheLife("hours");
  cacheTag(MODELS_TAG);

  const all: Record<string, StoredModel> = {};
  const supabase = getSupabaseAdmin();
  if (!supabase) return all;
  // "*" rather than a list: naming a column the database doesn't have yet would hide every 3D model.
  const { data, error } = await supabase.from("product_models").select("*");
  if (error) {
    console.error("[product-models] Supabase query failed:", error.message);
    return all;
  }
  const bucket = supabase.storage.from(MODELS_BUCKET);
  const publicUrl = (path: string) => bucket.getPublicUrl(path).data.publicUrl;
  for (const r of data as ModelRow[]) {
    const iosSrc = Object.fromEntries(
      Object.entries(r.usdz ?? {}).map(([key, path]) => [key, publicUrl(path)]),
    );
    all[r.slug] = {
      slug: r.slug,
      source: r.source,
      src: r.url,
      iosSrc,
      recipe: r.recipe,
      colors: r.colors,
      paint: r.paint,
      lidAnimation: r.lid_animation ?? undefined,
      updatedAt: r.updated_at,
      lid: r.lid
        ? {
            name: r.lid.name,
            src: publicUrl(r.lid.path),
            baseSrc: publicUrl(r.lid.base),
            baseLidAnimation: r.lid.baseLidAnimation,
            placement: r.lid.placement,
            sizeCm: r.lid.sizeCm ?? null,
            price: r.lid.price ?? null,
          }
        : null,
    };
  }
  return all;
}
