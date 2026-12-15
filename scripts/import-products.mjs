/**
 * Copies the product catalog from the Neoflam API (api.neoflam.uz) into the Supabase `products` table.
 *
 *   node scripts/import-products.mjs            # dry run: prints what it would save
 *   node scripts/import-products.mjs --write    # saves (insert new slugs, update existing ones)
 *   node scripts/import-products.mjs --write --site=https://neoflam.uz   # also refreshes that site
 *   node scripts/import-products.mjs --write --photos-only   # only refreshes photos; names, prices etc. untouched
 *
 * After saving it asks the site (default http://localhost:3000) to refresh its cached product list via
 * /api/revalidate/products, signed with the service role key (the key itself is never sent).
 *
 * Safe to run again: products are matched by slug. Products that exist only in Supabase (made in the
 * Studio) are left alone. Uses NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY from .env.local.
 *
 * What gets mapped (the API has more than our product fields hold):
 * - name: English title without "NEOFLAM" and the spec list, keeping the size ("FIKA Frying pan 24 cm").
 * - tagline: the API's short description in each language.
 * - collection: the API's "Series" spec ("FIKA", "Bien", "Perfect Seal"); drives the home page collections.
 * - category / type / colours / feature tags: read from the product's own title, specs and features.
 * - image: the main photo; gallery: the other photos. With --write each photo is saved as a high-quality WebP
 *   (longest side 2000 px, quality 92) in our product-images bucket under api/, because the API's 1-17 MB PNGs
 *   were too slow to resize on the fly. Photos already stored are not downloaded again. The site then sends them
 *   at quality 90 (see ProductImage). Bump PHOTO_VERSION to store every photo again with new settings.
 * - Products without any photo are saved hidden, to be switched on in the Studio once they have one.
 * - Photos picked by hand win: when a product's main photo in Supabase is not one this script stored (it lives
 *   outside product-images/api/, e.g. uploaded in the Studio or swapped in for better quality), its photos are
 *   kept as they are and only the other fields are updated.
 */
import { createHash, createHmac } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";

const API = "https://api.neoflam.uz/api/v1/products?per_page=100";
const LOCALES = ["en", "ru", "uz"];
const write = process.argv.includes("--write");
const photosOnly = process.argv.includes("--photos-only");
const site = (process.argv.find((a) => a.startsWith("--site="))?.slice(7) ?? "http://localhost:3000").replace(/\/$/, "");

process.loadEnvFile(".env.local");

async function fetchCatalog(lang) {
  const res = await fetch(API, { headers: { "Accept-Language": lang, Accept: "application/json" } });
  if (!res.ok) throw new Error(`API ${lang}: HTTP ${res.status}`);
  const body = await res.json();
  if (body.meta?.total_pages > 1) throw new Error("The API now has more than one page: add paging here.");
  return body.data;
}

const BUCKET = "product-images";
const FOLDER = "api";
/**
 * Part of each stored file name. Bump it when the conversion below changes: the new names make every photo
 * convert again, and browsers and the image optimizer can't serve an old cached copy under a new name.
 * v1 (no suffix): 1600 px, quality 82. v2: 2000 px, quality 92.
 */
const PHOTO_VERSION = "v2";

/** Runs `fn` over `items`, at most `limit` at a time. */
async function pool(items, limit, fn) {
  const out = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i], i);
      }
    }),
  );
  return out;
}

/**
 * Copies every photo into our bucket as a WebP and returns a map from API URL to our public URL.
 * The file name comes from the API URL, so a photo is only converted once. A photo that fails falls back to an
 * older stored copy when there is one, otherwise it is left out.
 */
async function storePhotos(supabase, urls) {
  const { data: existing, error } = await supabase.storage.from(BUCKET).list(FOLDER, { limit: 10000 });
  if (error) throw new Error(`Could not list stored photos: ${error.message}`);
  const stored = new Set(existing.map((f) => f.name));
  const publicUrl = (name) => supabase.storage.from(BUCKET).getPublicUrl(`${FOLDER}/${name}`).data.publicUrl;

  let converted = 0;
  let before = 0;
  let after = 0;
  const failed = [];
  const pairs = await pool(urls, 6, async (url) => {
    const hash = createHash("sha1").update(url).digest("hex").slice(0, 20);
    const name = `${hash}-${PHOTO_VERSION}.webp`;
    const older = `${hash}.webp`;
    if (stored.has(name)) return [url, publicUrl(name)];
    try {
      const download = async () => {
        const res = await fetch(url, { signal: AbortSignal.timeout(90_000) });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return Buffer.from(await res.arrayBuffer());
      };
      // Large originals sometimes time out once: try a second time before giving up.
      const original = await download().catch(download);
      const webp = await sharp(original)
        .rotate()
        .resize({ width: 2000, height: 2000, fit: "inside", withoutEnlargement: true })
        .webp({ quality: 92, smartSubsample: true })
        .toBuffer();
      const { error: upError } = await supabase.storage
        .from(BUCKET)
        .upload(`${FOLDER}/${name}`, webp, { contentType: "image/webp", cacheControl: "31536000", upsert: true });
      if (upError) throw new Error(upError.message);
      converted++;
      before += original.length;
      after += webp.length;
      return [url, publicUrl(name)];
    } catch (e) {
      failed.push(`${url} (${e instanceof Error ? e.message : e})${stored.has(older) ? ", kept the older copy" : ""}`);
      return [url, stored.has(older) ? publicUrl(older) : null];
    }
  });

  const mb = (n) => (n / 1048576).toFixed(1);
  console.log(
    `Photos: ${urls.length} in total, ${converted} converted now${converted ? ` (${mb(before)} MB → ${mb(after)} MB)` : ""}, ${urls.length - converted - failed.length} already stored.`,
  );
  for (const f of failed) console.log(`  Could not copy ${f}`);
  return new Map(pairs.filter(([, ours]) => ours));
}

const lower = (s) => (s ?? "").toLowerCase();
const spec = (p, key) => p.specifications?.find((s) => s.key?.en === key)?.value?.en ?? null;

function nameOf(title) {
  const parts = title.replace(/^NEOFLAM\s+/i, "").split(",").map((s) => s.trim()).filter(Boolean);
  const size = parts.slice(1).find((s) => /^\d+([.,]\d+)?\s?(cm|mm|ml|l)$/i.test(s));
  // Series names are in capitals (FIKA, PERFECT SEAL); without one, keep the brand so "Frying pan" isn't bare.
  const head = /^[A-Z0-9-]{2,}\b/.test(parts[0]) ? parts[0] : `NEOFLAM ${parts[0]}`;
  return size ? `${head} ${size}` : head;
}

function categoryOf(kind) {
  if (/container/.test(kind)) return "storage";
  if (/cooktop|spatula|stand|knife/.test(kind)) return "gadget";
  if (/mug|cup|plate|bowl/.test(kind)) return "tableware";
  return "cookware";
}

function typeOf(kind) {
  if (/frying pan|omelette pan|crepe pan|grill pan/.test(kind)) return "pans";
  if (/wok|multi-pan/.test(kind)) return "deep";
  if (/casserole|saucepan|milk pan|stockpot|pot\b/.test(kind)) return "pots";
  return null;
}

const COLORS = {
  blue: "blue",
  brown: "brown",
  black: "black",
  white: "white",
  "stone white": "white",
  cream: "cream",
  "cream beige": "cream",
  beige: "cream",
  ivory: "cream",
  yellow: "yellow",
  pink: "pink",
  red: "red",
};

function featuresOf(p) {
  // Only the product's own title, features and specs; never the care text (it mentions things to avoid).
  const text = lower([p.title, ...(p.features ?? []).map((f) => f.en), ...(p.specifications ?? []).map((s) => s.value?.en)].join(" | "));
  const has = (re) => re.test(text);
  const tags = [];
  if (has(/pfas[- ]free|free of pfas|no pfas/)) tags.push("pfasFree");
  if (has(/ceramic coating|ceramic non-stick/)) tags.push("ceramic");
  if (has(/induction/) && !has(/not (suitable )?for induction|no induction/)) tags.push("induction");
  if (has(/oven[- ]safe|oven-proof|ovenproof|safe in the oven/)) tags.push("ovenSafe");
  if (has(/dishwasher[- ]safe/) && !has(/not dishwasher/)) tags.push("dishwasher");
  if (has(/microwave[- ]safe|microwave/) && !has(/not (for )?microwave|not microwave/)) tags.push("microwave");
  if (has(/wooden handle|wood handle/)) tags.push("woodHandle");
  if (has(/glass lid/) && !has(/without glass lid|no lid/)) tags.push("glassLid");
  if (has(/airtight/)) tags.push("airtight");
  return tags;
}

function photos(p) {
  // Main photo first, then the API's order. Most photos have neither, and the API returns them in a different
  // order each time, so ties go oldest upload first (the URLs carry the upload date): that is the product shot.
  const list = [...(p.images ?? [])].sort(
    (a, b) => Number(b.is_main) - Number(a.is_main) || a.sort_order - b.sort_order || a.url.localeCompare(b.url),
  );
  const urls = [...new Set(list.map((i) => i.url).filter(Boolean))];
  return { image: urls[0] ?? "", gallery: urls.slice(1) };
}

const [en, ru, uz] = await Promise.all(LOCALES.map(fetchCatalog));
const bySlug = (list) => new Map(list.map((p) => [p.slug, p]));
const ruMap = bySlug(ru);
const uzMap = bySlug(uz);

// Featured products first, then the API's own order.
const ordered = [...en.filter((p) => p.is_featured), ...en.filter((p) => !p.is_featured)];

const rows = ordered
  .filter((p) => p.is_active !== false && p.slug && Number(p.price) > 0)
  .map((p, i) => {
    const kind = lower(nameOf(p.title).replace(/^[A-Z0-9\- ]+(?=\s[A-Z][a-z])/, ""));
    const category = categoryOf(kind);
    const color = COLORS[lower(spec(p, "Color") ?? spec(p, "Colour"))];
    const { image, gallery } = photos(p);
    const tagline = (m) => m.get(p.slug)?.short_desc?.trim() || p.short_desc?.trim() || "";
    return {
      slug: p.slug,
      name: nameOf(p.title),
      collection: spec(p, "Series")?.trim() || null,
      category,
      product_type: category === "cookware" ? typeOf(kind) : null,
      colors: color ? [color] : [],
      price_uzs: Math.round(Number(p.price)),
      image_url: image,
      gallery,
      tagline_en: p.short_desc?.trim() ?? "",
      tagline_ru: tagline(ruMap),
      tagline_uz: tagline(uzMap),
      features: featuresOf(p),
      variants: [],
      sort_order: i + 1,
      added_at: (p.created_at ?? new Date().toISOString()).slice(0, 10),
      is_active: Boolean(image),
    };
  });

for (const r of rows) {
  console.log(
    [r.sort_order, r.is_active ? "" : "HIDDEN", r.category, r.product_type ?? "-", r.colors.join("/") || "-", r.name, r.price_uzs, `${r.gallery.length + (r.image_url ? 1 : 0)} photos`, r.features.join(",")]
      .filter((x) => x !== "")
      .join(" | "),
  );
}
const skipped = en.length - rows.length;
console.log(`\n${rows.length} products${skipped ? `, ${skipped} skipped (inactive or no price)` : ""}, ${rows.filter((r) => !r.is_active).length} hidden (no photo).`);

if (!write) {
  console.log("Dry run. Add --write to save.");
} else {
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
  });

  // Products whose photos were picked by hand (main photo not stored by this script) keep their photos.
  const { data: current, error: currentError } = await supabase
    .from("products")
    .select("slug, image_url, gallery")
    .in("slug", rows.map((r) => r.slug));
  if (currentError) throw new Error(`Reading current photos failed: ${currentError.message}`);
  const handPicked = new Map(
    current.filter((c) => c.image_url && !c.image_url.includes(`/${BUCKET}/${FOLDER}/`)).map((c) => [c.slug, c]),
  );
  if (handPicked.size) console.log(`Keeping hand-picked photos for: ${[...handPicked.keys()].join(", ")}`);

  const ours = await storePhotos(
    supabase,
    [...new Set(rows.filter((r) => !handPicked.has(r.slug)).flatMap((r) => [r.image_url, ...r.gallery]).filter(Boolean))],
  );
  for (const r of rows) {
    const kept = handPicked.get(r.slug);
    if (kept) {
      r.image_url = kept.image_url;
      r.gallery = kept.gallery ?? [];
    } else {
      const list = [r.image_url, ...r.gallery].map((u) => ours.get(u)).filter(Boolean);
      r.image_url = list[0] ?? "";
      r.gallery = list.slice(1);
    }
    r.is_active = Boolean(r.image_url);
  }

  if (photosOnly) {
    // Only the photo columns of products that already exist, and never hand-picked ones.
    const existing = new Set(current.map((c) => c.slug));
    const targets = rows.filter((r) => existing.has(r.slug) && !handPicked.has(r.slug) && r.image_url);
    for (const r of targets) {
      const { error } = await supabase.from("products").update({ image_url: r.image_url, gallery: r.gallery }).eq("slug", r.slug);
      if (error) throw new Error(`Saving photos of ${r.slug} failed: ${error.message}`);
    }
    console.log(`Updated photos of ${targets.length} products (other fields untouched).`);
  } else {
    const { error } = await supabase.from("products").upsert(rows, { onConflict: "slug" });
    if (error) throw new Error(`Saving failed: ${error.message}`);
    console.log(`Saved ${rows.length} products.`);
  }

  const timestamp = String(Date.now());
  const signature = createHmac("sha256", process.env.SUPABASE_SERVICE_ROLE_KEY).update(timestamp).digest("hex");
  const res = await fetch(`${site}/api/revalidate/products`, {
    method: "POST",
    headers: { "x-timestamp": timestamp, "x-signature": signature },
  }).catch(() => null);
  console.log(
    res?.ok
      ? `Refreshed the product list on ${site}.`
      : `Could not refresh ${site} (${res ? `HTTP ${res.status}` : "not reachable"}); it shows the new products within a few hours, or after a deploy.`,
  );
}
