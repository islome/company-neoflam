"use server";

import { updateTag } from "next/cache";
import {
  categoryKeys,
  colorKeys,
  featureKeys,
  typeKeys,
  type CategoryKey,
  type ColorKey,
  type FeatureKey,
  type TypeKey,
} from "@/data/catalog";
import type { LidPlacement, ModelRecipe } from "@/data/models";
import { readLidTerms, type LidTerms } from "@/lib/catalog/lid";
import { variantTypes, type Variant } from "@/data/variants";
import { getStudioProducts } from "@/lib/catalog/products";
import { MODELS_BUCKET, MODELS_TAG } from "@/lib/catalog/product-models";
import { requireStudio, signIn, signOut } from "@/lib/studio/studio-auth";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { getDictionary } from "@/i18n/get-dictionary";

const OFFERS_TAG = "offers";

export type LoginState = { error: string | null };

export async function login(_prev: LoginState, form: FormData): Promise<LoginState> {
  const ok = await signIn(String(form.get("password") ?? ""));
  return { error: ok ? null : "Wrong password." };
}

export async function logout() {
  await signOut();
}

type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };

function storage() {
  const supabase = getSupabaseAdmin();
  if (!supabase) throw new Error("Supabase is not configured, so models can't be saved yet. Download the .glb instead.");
  return supabase;
}

async function checkSlug(slug: string) {
  if (!/^[a-z0-9-]{1,120}$/.test(slug)) throw new Error("Invalid product.");
  const products = await getStudioProducts();
  if (!products.some((p) => p.slug === slug)) throw new Error("Unknown product.");
}

const fail = (e: unknown): { ok: false; error: string } => ({
  ok: false,
  error: e instanceof Error ? e.message : "Something went wrong.",
});

type Slot = { path: string; signedUrl: string };

/**
 * Step 1 of saving: one-time URLs the browser uploads the .glb and its iPhone AR (.usdz)
 * files to directly (no size limit on our server). A model with an uploaded lid also keeps
 * the lid and the model without it as separate files.
 */
export async function createModelUploads(
  slug: string,
  arFiles: number,
  withLid = false,
): Promise<Result<{ glb: Slot; usdz: Slot[]; lid: { file: Slot; base: Slot } | null }>> {
  try {
    await requireStudio();
    await checkSlug(slug);
    const count = Math.round(Number(arFiles));
    if (!Number.isFinite(count) || count < 0 || count > 8) throw new Error("Too many AR files.");
    const stamp = Date.now();
    const bucket = storage().storage.from(MODELS_BUCKET);
    const slot = async (path: string): Promise<Slot> => {
      const { data, error } = await bucket.createSignedUploadUrl(path);
      if (error || !data) throw new Error(error?.message ?? "Could not start the upload.");
      return { path: data.path, signedUrl: data.signedUrl };
    };
    const glb = await slot(`${slug}/${stamp}.glb`);
    const usdz = await Promise.all(Array.from({ length: count }, (_, i) => slot(`${slug}/${stamp}-${i}.usdz`)));
    const lid = withLid ? { file: await slot(`${slug}/${stamp}-lid.glb`), base: await slot(`${slug}/${stamp}-base.glb`) } : null;
    return { ok: true, glb, usdz, lid };
  } catch (e) {
    return fail(e);
  }
}

/** A product_models row's `lid`: see the migration that adds it. */
type LidRow = LidTerms & { name: string; path: string; base: string; baseLidAnimation: string | null; placement: LidPlacement };

/** Checks a lid's size and price again on the server. */
const cleanLidTerms = (t: LidTerms) =>
  readLidTerms({ sizeCm: String(t?.sizeCm), price: String(t?.price), included: t?.price === null });

export type SaveInput = {
  slug: string;
  path: string;
  source: "recipe" | "upload";
  recipe: ModelRecipe | null;
  colors: { key: ColorKey; hex: string }[];
  paint: string[];
  lidAnimation: string | null;
  /** The uploaded lid that is on the model, if any. */
  lid: LidRow | null;
  /** iPhone AR file per colour key ("default" when the model has no colour options). */
  usdz: Record<string, string>;
};

const ownFile = (slug: string, path: unknown, ext: string) =>
  typeof path === "string" && path.startsWith(`${slug}/`) && path.endsWith(ext) && !path.includes("..");

const animationName = (name: unknown) => (typeof name === "string" && name.length <= 60 ? name : null);

function cleanLid(slug: string, lid: SaveInput["lid"]): LidRow | null {
  if (!lid) return null;
  if (!ownFile(slug, lid.path, "-lid.glb") || !ownFile(slug, lid.base, "-base.glb")) throw new Error("Invalid lid file path.");
  const p = lid.placement;
  const within = (value: unknown, min: number, max: number) => {
    const n = Number(value);
    if (!Number.isFinite(n) || n < min || n > max) throw new Error("Check the lid's size and position.");
    return n;
  };
  return {
    name: String(lid.name ?? "").trim().slice(0, 120) || "lid.glb",
    path: lid.path,
    base: lid.base,
    baseLidAnimation: animationName(lid.baseLidAnimation),
    placement: {
      size: within(p?.size, 50, 150),
      up: within(p?.up, -200, 200),
      side: within(p?.side, -200, 200),
      front: within(p?.front, -200, 200),
      turn: within(p?.turn, -180, 180),
      flip: !!p?.flip,
      keepOwnLid: !!p?.keepOwnLid,
    },
    ...cleanLidTerms(lid),
  };
}

function clean(input: SaveInput) {
  if (!ownFile(input.slug, input.path, ".glb")) throw new Error("Invalid file path.");
  const usdz = Object.fromEntries(
    Object.entries(input.usdz && typeof input.usdz === "object" ? input.usdz : {}).filter(
      ([key, path]) => (key === "default" || colorKeys.includes(key as ColorKey)) && ownFile(input.slug, path, ".usdz"),
    ),
  );
  if (input.source !== "recipe" && input.source !== "upload") throw new Error("Invalid source.");
  const colors = (Array.isArray(input.colors) ? input.colors : []).slice(0, 8).filter(
    (c) => colorKeys.includes(c?.key) && /^#[0-9a-f]{6}$/i.test(c?.hex ?? ""),
  );
  const paint = (Array.isArray(input.paint) ? input.paint : [])
    .filter((p) => typeof p === "string" && p.length > 0 && p.length <= 60)
    .slice(0, 20);
  const lidAnimation = animationName(input.lidAnimation);
  const lid = cleanLid(input.slug, input.lid);
  const recipe = input.source === "recipe" ? input.recipe : null;
  if (recipe && JSON.stringify(recipe).length > 10_000) throw new Error("Recipe is too large.");
  return { colors, paint, lidAnimation, lid, recipe, usdz };
}

/** Every file a saved model owns in the bucket. */
const modelFiles = (row: { storage_path: string | null; usdz: Record<string, string> | null; lid?: LidRow | null } | null) =>
  row ? [row.storage_path, row.lid?.path, row.lid?.base, ...Object.values(row.usdz ?? {})].filter((p): p is string => !!p) : [];

/** Step 2 of saving: records the uploaded file on the product and refreshes product pages. */
export async function saveModel(input: SaveInput): Promise<Result> {
  try {
    await requireStudio();
    await checkSlug(input.slug);
    const { colors, paint, lidAnimation, lid, recipe, usdz } = clean(input);
    const db = storage();
    const { data: previous } = await db.from("product_models").select("*").eq("slug", input.slug).maybeSingle();
    const url = db.storage.from(MODELS_BUCKET).getPublicUrl(input.path).data.publicUrl;
    const { error } = await db.from("product_models").upsert({
      slug: input.slug,
      source: input.source,
      url,
      storage_path: input.path,
      recipe,
      colors,
      paint,
      lid_animation: lidAnimation,
      // Left out when there is nothing to say, so other models still save before the `lid` column is added.
      ...(lid || previous?.lid ? { lid } : {}),
      usdz,
      updated_at: new Date().toISOString(),
    });
    if (error) throw new Error(error.message);
    const keep = new Set([input.path, lid?.path, lid?.base, ...Object.values(usdz)]);
    const stale = modelFiles(previous).filter((p) => !keep.has(p));
    if (stale.length) await db.storage.from(MODELS_BUCKET).remove(stale);
    updateTag(MODELS_TAG);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** Changes only the size and price of a product's saved lid. */
export async function saveLidTerms(slug: string, input: LidTerms): Promise<Result> {
  try {
    await requireStudio();
    await checkSlug(slug);
    const terms = cleanLidTerms(input);
    const db = storage();
    const { data: row, error: findError } = await db.from("product_models").select("*").eq("slug", slug).maybeSingle();
    if (findError) throw new Error(findError.message);
    if (!row?.lid) throw new Error("This product has no saved lid. Reload the page and upload it again.");
    const { error } = await db.from("product_models").update({ lid: { ...row.lid, ...terms } }).eq("slug", slug);
    if (error) throw new Error(error.message);
    updateTag(MODELS_TAG);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** Removes a saved model and its files. */
export async function deleteModel(slug: string): Promise<Result> {
  try {
    await requireStudio();
    await checkSlug(slug);
    const db = storage();
    const { data: row } = await db.from("product_models").select("*").eq("slug", slug).maybeSingle();
    const { error } = await db.from("product_models").delete().eq("slug", slug);
    if (error) throw new Error(error.message);
    const files = modelFiles(row);
    if (files.length) await db.storage.from(MODELS_BUCKET).remove(files);
    updateTag(MODELS_TAG);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/* ---------- products ---------- */

const PRODUCTS_TAG = "products";
const IMAGES_BUCKET = "product-images";
const IMAGE_TYPES: Record<string, string> = { jpg: "jpg", jpeg: "jpg", png: "png", webp: "webp", avif: "avif" };

/** A one-time URL the browser uploads a product photo to (max 10 MB, set on the bucket). */
export async function createImageUpload(ext: string): Promise<Result<{ path: string; signedUrl: string; publicUrl: string }>> {
  try {
    await requireStudio();
    const kind = IMAGE_TYPES[ext.toLowerCase()];
    if (!kind) throw new Error("Use a JPG, PNG, WebP or AVIF photo.");
    const db = storage();
    const path = `products/${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${kind}`;
    const { data, error } = await db.storage.from(IMAGES_BUCKET).createSignedUploadUrl(path);
    if (error || !data) throw new Error(error?.message ?? "Could not start the upload.");
    const publicUrl = db.storage.from(IMAGES_BUCKET).getPublicUrl(path).data.publicUrl;
    return { ok: true, path: data.path, signedUrl: data.signedUrl, publicUrl };
  } catch (e) {
    return fail(e);
  }
}

export type ProductInput = {
  isNew: boolean;
  slug: string;
  name: string;
  category: CategoryKey;
  /** Pots, frying pans or deep pans; only kept for cookware. */
  type: TypeKey | null;
  colors: ColorKey[];
  features: FeatureKey[];
  price: number | null;
  tagline: { uz: string; ru: string; en: string };
  /** Main photo first. */
  photos: string[];
  /** Sizes in the collection. */
  variants: Variant[];
  /** For a set: slugs of the products it contains (each of their pages then shows the set). */
  setItems?: string[];
  /**
   * Brand / collection ("FIKA Apex", "Bien"). Left out, the product keeps the one it has: the product form doesn't
   * edit it, the set form does.
   */
  collection?: string | null;
  /** Maker ("Neoflam"). Left out, the product keeps the one it has. */
  brand?: string;
  active: boolean;
  /** false = sold out. Left out, the product keeps what it has (new products start in stock). */
  inStock?: boolean;
  /** Fiscal receipt details. Left out, the product keeps what it has. Empty strings / null clear them. */
  fiscal?: { mxik: string | null; packageCode: string | null; vatPercent: number | null };
};

/** Checks the fiscal fields: MXIK is 17 digits, the package code digits only, VAT 0–100%. */
function cleanFiscal(f: NonNullable<ProductInput["fiscal"]>) {
  const digits = (v: unknown) => String(v ?? "").replace(/\s+/g, "");
  const mxik = digits(f.mxik) || null;
  const packageCode = digits(f.packageCode) || null;
  const vat = f.vatPercent === null || f.vatPercent === undefined || String(f.vatPercent).trim() === "" ? null : Number(f.vatPercent);
  if (mxik !== null && !/^\d{17}$/.test(mxik)) throw new Error("The MXIK code must be exactly 17 digits (from tasnif.soliq.uz).");
  if (packageCode !== null && !/^\d{1,20}$/.test(packageCode)) throw new Error("The package code may only use digits.");
  if (vat !== null && !(Number.isInteger(vat) && vat >= 0 && vat <= 100)) throw new Error("VAT must be a whole number from 0 to 100.");
  return { mxik_code: mxik, package_code: packageCode, vat_percent: vat };
}

function cleanVariants(list: unknown): Variant[] {
  if (!Array.isArray(list)) return [];
  if (list.length > 30) throw new Error("Up to 30 sizes per product.");
  return list.map((v, i) => {
    const type = v?.type;
    const sizeCm = Number(v?.sizeCm);
    const volumeL = v?.volumeL === null || v?.volumeL === undefined || v?.volumeL === "" ? null : Number(v.volumeL);
    const code = typeof v?.code === "string" && v.code.trim() ? v.code.trim().slice(0, 40) : null;
    if (!variantTypes.includes(type)) throw new Error(`Size ${i + 1}: pick a type.`);
    if (!Number.isFinite(sizeCm) || sizeCm <= 0 || sizeCm > 200) throw new Error(`Size ${i + 1}: enter the size in cm.`);
    if (volumeL !== null && (!Number.isFinite(volumeL) || volumeL <= 0 || volumeL > 100)) throw new Error(`Size ${i + 1}: check the volume.`);
    return { code, type, sizeCm, volumeL };
  });
}

/** Photos must come from our own storage, the Neoflam global site, or the site's own /images folder. */
function allowedPhoto(url: string) {
  const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL;
  return (
    (!!supabase && url.startsWith(`${supabase}/storage/v1/object/public/${IMAGES_BUCKET}/`)) ||
    url.startsWith("https://neoflam.com/upload/") ||
    url.startsWith("https://neoflam.com/en/img/") ||
    /^\/images\/[\w./-]+$/.test(url)
  );
}

/** Creates or updates a product. New products go to the end of the "featured" order. */
export async function saveProduct(input: ProductInput): Promise<Result<{ slug: string }>> {
  try {
    await requireStudio();
    const slug = String(input.slug ?? "").trim();
    // New addresses are capped at 80 characters; some imported products already have longer ones (up to 120).
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
      throw new Error("The web address may only use lowercase letters, numbers and dashes.");
    }
    if (slug.length > (input.isNew ? 80 : 120)) throw new Error("The web address is too long (up to 80 characters).");
    if (slug === "studio") throw new Error("That web address is reserved.");
    const name = String(input.name ?? "").trim();
    if (!name || name.length > 80) throw new Error("Give the product a name (up to 80 characters).");
    if (!categoryKeys.includes(input.category)) throw new Error("Pick a category.");
    const type = input.category === "cookware" && input.type && typeKeys.includes(input.type) ? input.type : null;
    const colors = [...new Set((input.colors ?? []).filter((c) => colorKeys.includes(c)))];
    const features = [...new Set((input.features ?? []).filter((f) => featureKeys.includes(f)))];
    const price = input.price === null || input.price === undefined ? null : Math.round(Number(input.price));
    if (price !== null && (!Number.isFinite(price) || price < 0 || price > 1_000_000_000)) throw new Error("Check the price.");
    const tagline = {
      uz: String(input.tagline?.uz ?? "").trim().slice(0, 300),
      ru: String(input.tagline?.ru ?? "").trim().slice(0, 300),
      en: String(input.tagline?.en ?? "").trim().slice(0, 300),
    };
    const photos = (input.photos ?? []).map(String).slice(0, 13);
    if (!photos.length) throw new Error("Add at least one photo.");
    if (!photos.every(allowedPhoto)) throw new Error("One of the photos has an unexpected address. Upload it again.");
    const variants = cleanVariants(input.variants);
    const setItems = [...new Set((Array.isArray(input.setItems) ? input.setItems : []).map(String))].filter((s) => s !== slug);
    if (setItems.length > 20) throw new Error("A set can list up to 20 products.");
    if (!setItems.every((s) => /^[a-z0-9-]{1,120}$/.test(s))) throw new Error("One of the set's products is invalid.");

    const collection =
      input.collection === undefined ? undefined : String(input.collection ?? "").replace(/\s+/g, " ").trim().slice(0, 40) || null;

    const brand = input.brand === undefined ? undefined : String(input.brand).replace(/\s+/g, " ").trim().slice(0, 40) || "Neoflam";
    const fiscal = input.fiscal === undefined ? undefined : cleanFiscal(input.fiscal);

    const db = storage();
    if (setItems.length) {
      const { data: found, error: findError } = await db.from("products").select("slug").in("slug", setItems);
      if (findError) throw new Error(findError.message);
      if ((found ?? []).length !== setItems.length) throw new Error("One of the set's products no longer exists. Remove it and save again.");
    }
    const row = {
      name,
      category: input.category,
      product_type: type,
      colors,
      features,
      price_uzs: price,
      image_url: photos[0],
      gallery: photos.slice(1),
      variants,
      set_items: setItems,
      ...(collection === undefined ? {} : { collection }),
      ...(brand === undefined ? {} : { brand }),
      ...(input.inStock === undefined ? {} : { in_stock: !!input.inStock }),
      ...(fiscal ?? {}),
      tagline_uz: tagline.uz,
      tagline_ru: tagline.ru,
      tagline_en: tagline.en,
      is_active: !!input.active,
      updated_at: new Date().toISOString(),
    };

    if (input.isNew) {
      const { data: last } = await db.from("products").select("sort_order").order("sort_order", { ascending: false }).limit(1).maybeSingle();
      const { error } = await db.from("products").insert({ ...row, slug, sort_order: (last?.sort_order ?? 0) + 1 });
      if (error) throw new Error(error.code === "23505" ? "A product with that web address already exists." : error.message);
    } else {
      const { data, error } = await db.from("products").update(row).eq("slug", slug).select("slug");
      if (error) throw new Error(error.message);
      if (!data?.length) throw new Error("That product no longer exists.");
    }
    updateTag(PRODUCTS_TAG);
    return { ok: true, slug };
  } catch (e) {
    return fail(e);
  }
}

/** Storage path of a photo in our product-images bucket, or null for outside photos. */
function ownPhotoPath(url: string) {
  const prefix = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${IMAGES_BUCKET}/`;
  return process.env.NEXT_PUBLIC_SUPABASE_URL && url.startsWith(prefix) ? decodeURIComponent(url.slice(prefix.length)) : null;
}

/** Deletes a product for good: its row, its 3D model and AR files, and the photos uploaded for it. */
export async function deleteProduct(slug: string): Promise<Result> {
  try {
    await requireStudio();
    await checkSlug(slug);
    const db = storage();
    const { data: product } = await db.from("products").select("image_url, gallery").eq("slug", slug).maybeSingle();
    const { data: model } = await db.from("product_models").select("*").eq("slug", slug).maybeSingle();

    // The row first: if this fails nothing is lost; leftover files after it are harmless.
    const { error } = await db.from("products").delete().eq("slug", slug);
    if (error) throw new Error(error.message);
    if (model) await db.from("product_models").delete().eq("slug", slug);
    // Offers for this product: one only for it (such as a set's gift) goes with it; others just drop it.
    const { data: linked } = await db.from("neoflam_offers").select("slug, product_slugs").contains("product_slugs", [slug]);
    for (const offer of linked ?? []) {
      const rest = (offer.product_slugs as string[]).filter((s) => s !== slug);
      if (rest.length) await db.from("neoflam_offers").update({ product_slugs: rest }).eq("slug", offer.slug);
      else await db.from("neoflam_offers").delete().eq("slug", offer.slug);
    }

    const files = modelFiles(model);
    if (files.length) await db.storage.from(MODELS_BUCKET).remove(files);
    // Keep photos something else still shows: a set made with "Use the pieces' photos" shares them with its
    // pieces, and offers can reuse product photos as banners.
    const [{ data: others, error: othersError }, { data: offers, error: offersError }] = await Promise.all([
      db.from("products").select("image_url, gallery"),
      db.from("neoflam_offers").select("gift_image, banner_image, page_image, badge_image"),
    ]);
    const inUse = new Set<string>([
      ...(others ?? []).flatMap((o) => [o.image_url, ...(o.gallery ?? [])]),
      ...(offers ?? []).flatMap((o) => [o.gift_image, o.banner_image, o.page_image, o.badge_image]),
    ]);
    const photos = [product?.image_url, ...(product?.gallery ?? [])]
      .filter((u): u is string => typeof u === "string" && !inUse.has(u))
      .map(ownPhotoPath)
      .filter((p): p is string => !!p);
    // Without the full picture, leave the photos: a stray file is harmless, a missing one isn't.
    if (photos.length && !othersError && !offersError) await db.storage.from(IMAGES_BUCKET).remove(photos);

    updateTag(PRODUCTS_TAG);
    updateTag(MODELS_TAG);
    updateTag(OFFERS_TAG);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

type GiftNames = Record<"uz" | "ru" | "en", string>;
const OFFER_TEXTS = ["title", "page_title", "text"] as const;

/** An offer's texts for a gift: the set wording for sets ("Buy the set and get..."), plainer wording for products. */
function giftTexts(product: string, g: GiftNames, isSet: boolean) {
  return {
    title_uz: `${product} + ${g.uz} sovg‘a`,
    title_ru: `${product} + ${g.ru} в подарок`,
    title_en: `${product} + ${g.en} as a gift`,
    page_title_uz: isSet ? `Naborni xarid qiling — ${g.uz} bizdan sovg‘a!` : `Xarid qiling — ${g.uz} bizdan sovg‘a!`,
    page_title_ru: isSet ? `Купите набор — ${g.ru} от нас в подарок!` : `Купите — ${g.ru} от нас в подарок!`,
    page_title_en: isSet ? `Buy the set and get ${g.en} from us as a gift!` : `Buy it and get ${g.en} from us as a gift!`,
    text_uz: `${product} xarid qilganlarga ${g.uz} sovg‘a qilinadi.`,
    text_ru: isSet ? `При покупке набора ${product} — ${g.ru} в подарок.` : `При покупке ${product} — ${g.ru} в подарок.`,
    text_en: `Every ${product} comes with ${g.en} as a gift.`,
  };
}

/**
 * Sets, changes or removes the free gift that comes with a product (or set): buying it adds `giftSlug`, another
 * product in the shop, for free. `giftSlug` null removes the gift.
 *
 * The gift lives in a gift offer for this product alone. A new one gets texts in all three languages and the product's
 * photo as its banner. Changing the gift keeps the offer's own wording (such as a New Year campaign) and only swaps
 * the gift's name in it. Offers shared by several products are left to Supabase.
 */
export async function setProductGift(slug: string, giftSlug: string | null): Promise<Result> {
  try {
    await requireStudio();
    if (slug === giftSlug) throw new Error("A product can't be its own gift.");
    const db = storage();
    const { data: product, error } = await db.from("products").select("slug, name, image_url, set_items").eq("slug", slug).maybeSingle();
    if (error) throw new Error(error.message);
    if (!product) throw new Error("That product no longer exists.");

    const { data: offers, error: offersError } = await db
      .from("neoflam_offers")
      .select("slug, product_slugs, gift_name_uz, gift_name_ru, gift_name_en, title_uz, title_ru, title_en, page_title_uz, page_title_ru, page_title_en, text_uz, text_ru, text_en")
      .eq("kind", "gift")
      .contains("product_slugs", [slug]);
    if (offersError) throw new Error(offersError.message);
    const own = (offers ?? []).find((o) => (o.product_slugs as string[]).length === 1);
    if (!own && offers?.length) {
      throw new Error("This product's gift comes from an offer shared with other products. Change that offer in Supabase.");
    }

    if (giftSlug === null) {
      if (own) {
        const { error: deleteError } = await db.from("neoflam_offers").delete().eq("slug", own.slug);
        if (deleteError) throw new Error(deleteError.message);
      }
    } else {
      const { data: gift, error: giftError } = await db
        .from("products")
        .select("slug, name, image_url, colors, is_active")
        .eq("slug", giftSlug)
        .maybeSingle();
      if (giftError) throw new Error(giftError.message);
      if (!gift) throw new Error("The gift product no longer exists.");
      if (!gift.is_active) throw new Error("The gift is hidden from the shop. Make it visible first, so its page opens.");

      // Two products with the same name (the cream and the black Silicone Set): add the colour to tell them apart.
      const { count } = await db.from("products").select("slug", { count: "exact", head: true }).eq("name", gift.name);
      const colour = (count ?? 0) > 1 && gift.colors?.length === 1 ? (gift.colors[0] as ColorKey) : null;
      const [uz, ru, en] = await Promise.all([getDictionary("uz"), getDictionary("ru"), getDictionary("en")]);
      const named = (colors: Record<ColorKey, string>) => (colour ? `${gift.name}, ${colors[colour].toLowerCase()}` : gift.name);
      const g: GiftNames = { uz: named(uz.catalog.colors), ru: named(ru.catalog.colors), en: named(en.catalog.colors) };
      const fresh = giftTexts(product.name, g, (product.set_items ?? []).length > 0);
      const gift_fields = {
        gift_product_slug: gift.slug,
        gift_name_uz: g.uz,
        gift_name_ru: g.ru,
        gift_name_en: g.en,
        gift_image: gift.image_url || null,
      };

      if (own) {
        // Keep the offer's wording: swap the old gift's name for the new one; texts without it are written afresh.
        const texts: Record<string, string> = {};
        for (const field of OFFER_TEXTS) {
          for (const l of ["uz", "ru", "en"] as const) {
            const key = `${field}_${l}` as const;
            const old = (own as Record<string, string | null>)[`gift_name_${l}`];
            const text = (own as Record<string, string | null>)[key];
            texts[key] = text && old && text.includes(old) ? text.split(old).join(g[l]) : fresh[key];
          }
        }
        const { error: updateError } = await db
          .from("neoflam_offers")
          .update({ ...gift_fields, ...texts, is_active: true, updated_at: new Date().toISOString() })
          .eq("slug", own.slug);
        if (updateError) throw new Error(updateError.message);
      } else {
        const { data: last } = await db.from("neoflam_offers").select("sort_order").order("sort_order", { ascending: false }).limit(1).maybeSingle();
        const { error: insertError } = await db.from("neoflam_offers").insert({
          slug: `${slug}-gift`.slice(0, 120),
          kind: "gift",
          product_slugs: [slug],
          ...gift_fields,
          ...fresh,
          banner_image: product.image_url || null,
          page_image: product.image_url || null,
          sort_order: (last?.sort_order ?? 0) + 1,
          is_active: true,
        });
        if (insertError) throw new Error(insertError.code === "23505" ? "A gift offer with this name already exists. Change it in Supabase." : insertError.message);
      }
    }
    updateTag(OFFERS_TAG);
    updateTag(PRODUCTS_TAG);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}
