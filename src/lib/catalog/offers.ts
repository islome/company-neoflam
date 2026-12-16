import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { Offer, Product } from "@/data/catalog";
import { getSupabaseAdmin } from "@/lib/supabase/server";

type OfferRow = {
  slug: string;
  kind: Offer["kind"];
  product_slugs: string[];
  percent: number | null;
  amount_uzs: number | null;
  gift_name_uz: string | null;
  gift_name_ru: string | null;
  gift_name_en: string | null;
  gift_image: string | null;
  gift_product_slug: string | null;
  title_uz: string;
  title_ru: string;
  title_en: string;
  page_title_uz: string | null;
  page_title_ru: string | null;
  page_title_en: string | null;
  text_uz: string;
  text_ru: string;
  text_en: string;
  banner_image: string | null;
  page_image: string | null;
  badge_image: string | null;
  starts_at: string | null;
  ends_at: string | null;
};

const toOffer = (r: OfferRow): Offer => ({
  slug: r.slug,
  kind: r.kind,
  productSlugs: r.product_slugs ?? [],
  percent: r.percent,
  amount: r.amount_uzs,
  gift:
    r.kind === "gift" && r.gift_name_uz && r.gift_name_ru && r.gift_name_en
      ? {
          name: { uz: r.gift_name_uz, ru: r.gift_name_ru, en: r.gift_name_en },
          image: r.gift_image,
          productSlug: r.gift_product_slug,
        }
      : null,
  title: { uz: r.title_uz, ru: r.title_ru, en: r.title_en },
  pageTitle:
    r.page_title_uz && r.page_title_ru && r.page_title_en
      ? { uz: r.page_title_uz, ru: r.page_title_ru, en: r.page_title_en }
      : null,
  text: { uz: r.text_uz, ru: r.text_ru, en: r.text_en },
  bannerImage: r.banner_image,
  pageImage: r.page_image,
  badgeImage: r.badge_image,
  endsAt: r.ends_at,
});

/**
 * Offers running right now, from the Supabase `neoflam_offers` table (edit rows in the Supabase table editor).
 * Re-read every minute or so, which is also how an offer starts and ends by itself at starts_at / ends_at.
 */
export async function getRunningOffers(): Promise<Offer[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("offers");

  const supabase = getSupabaseAdmin();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from("neoflam_offers")
    .select(
      "slug, kind, product_slugs, percent, amount_uzs, gift_name_uz, gift_name_ru, gift_name_en, gift_image, gift_product_slug, title_uz, title_ru, title_en, page_title_uz, page_title_ru, page_title_en, text_uz, text_ru, text_en, banner_image, page_image, badge_image, starts_at, ends_at",
    )
    .eq("is_active", true)
    .order("sort_order")
    .order("created_at");

  if (error) {
    console.error("[offers] Supabase query failed:", error.message);
    return [];
  }
  const now = Date.now();
  return (data as OfferRow[])
    .filter((r) => (!r.starts_at || Date.parse(r.starts_at) <= now) && (!r.ends_at || Date.parse(r.ends_at) > now))
    .map(toOffer)
    .filter((o) => o.kind !== "gift" || o.gift !== null);
}

/** Price after a discount offer, rounded to whole thousands of so‘m. */
export function discounted(price: number, offer: Offer): number {
  if (offer.kind === "percent" && offer.percent) return Math.max(0, Math.round((price * (100 - offer.percent)) / 100 / 1000) * 1000);
  if (offer.kind === "amount" && offer.amount) return Math.max(0, price - offer.amount);
  return price;
}

/** Attaches each product's offer (the first by sort order when several name it) and applies discounts. */
export function applyOffers(products: Product[], offers: Offer[]): Product[] {
  if (offers.length === 0) return products;
  const bySlug = new Map<string, Offer>();
  for (const offer of offers) for (const slug of offer.productSlugs) if (!bySlug.has(slug)) bySlug.set(slug, offer);

  return products.map((p) => {
    const offer = bySlug.get(p.slug);
    if (!offer) return p;
    if (offer.kind === "gift" || p.price === null) return { ...p, offer };
    const price = discounted(p.price, offer);
    return price < p.price ? { ...p, offer, price, listPrice: p.price } : { ...p, offer };
  });
}
