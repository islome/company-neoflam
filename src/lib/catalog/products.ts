import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { Product } from "@/data/catalog";
import type { Variant } from "@/data/variants";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { applyOffers, getRunningOffers } from "./offers";
import { getProductModels } from "./product-models";

type ProductRow = {
  slug: string;
  name: string;
  category: Product["category"];
  product_type: Product["type"];
  colors: Product["colors"];
  price_uzs: number | null;
  image_url: string;
  tagline_uz: string;
  tagline_ru: string;
  tagline_en: string;
  sort_order: number;
  added_at: string;
  gallery: string[] | null;
  features: Product["features"] | null;
  variants: Variant[] | null;
  collection: string | null;
  brand: string | null;
  set_items: string[] | null;
  is_active: boolean;
  in_stock: boolean | null;
};

const COLUMNS =
  "slug, name, category, product_type, colors, price_uzs, image_url, tagline_uz, tagline_ru, tagline_en, sort_order, added_at, gallery, features, variants, collection, brand, set_items, is_active, in_stock";

const toProduct = (r: ProductRow): Product => ({
  slug: r.slug,
  name: r.name,
  category: r.category,
  type: r.product_type,
  colors: r.colors,
  price: r.price_uzs,
  image: r.image_url,
  tagline: { uz: r.tagline_uz, ru: r.tagline_ru, en: r.tagline_en },
  rank: r.sort_order,
  addedAt: r.added_at,
  gallery: r.gallery ?? [],
  features: r.features ?? [],
  variants: r.variants ?? [],
  collection: r.collection,
  brand: r.brand ?? "Neoflam",
  setItems: r.set_items ?? [],
  inStock: r.in_stock ?? true,
});

/**
 * The product catalog with running offers applied (gifts attached, discounted prices) and each product's lid, which
 * is saved with its 3D model. See loadProducts, getRunningOffers and getProductModels for how each part is cached.
 */
export async function getProducts(): Promise<Product[]> {
  const [products, offers, models] = await Promise.all([loadProducts(), getRunningOffers(), getProductModels()]);
  return applyOffers(products, offers).map((p) => {
    const lid = models[p.slug]?.lid;
    return lid?.sizeCm ? { ...p, lid: { sizeCm: lid.sizeCm, price: lid.price } } : p;
  });
}

/**
 * Active products from the Supabase `products` table, filled from the Neoflam API by
 * scripts/import-products.mjs and edited in the Studio. Cached for hours; the Studio (on save) and the
 * import script (via /api/revalidate/products) refresh it.
 */
async function loadProducts(): Promise<Product[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("products");

  const supabase = getSupabaseAdmin();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from("products")
    .select(COLUMNS)
    .eq("is_active", true)
    .order("sort_order");

  if (error) {
    console.error("[products] Supabase query failed:", error.message);
    return [];
  }
  return (data as ProductRow[]).map(toProduct);
}

/** Fiscal receipt details, needed by the payment provider. Studio only: the shop never loads them. */
export type Fiscal = { mxik: string | null; packageCode: string | null; vatPercent: number | null };

export type StudioProduct = Product & { active: boolean; fiscal: Fiscal };

type StudioRow = ProductRow & { mxik_code: string | null; package_code: string | null; vat_percent: number | null };

/** Every product for the Studio, hidden ones included, never cached. */
export async function getStudioProducts(): Promise<StudioProduct[]> {
  const supabase = getSupabaseAdmin();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("products")
    .select(`${COLUMNS}, mxik_code, package_code, vat_percent`)
    .order("sort_order");
  if (error) throw new Error(`Could not load products: ${error.message}`);
  return (data as unknown as StudioRow[]).map((r) => ({
    ...toProduct(r),
    active: r.is_active,
    fiscal: { mxik: r.mxik_code, packageCode: r.package_code, vatPercent: r.vat_percent },
  }));
}
