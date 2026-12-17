import "server-only";
import { getSupabaseAdmin } from "@/lib/supabase/server";

/** A product's current gift, as the Studio shows it. */
export type StudioGift = {
  /** The gift offer it comes from. */
  offer: string;
  /** The gift product, or null when the offer names a gift that isn't in the shop (such as "FIKA lid"). */
  giftSlug: string | null;
  name: string;
  image: string | null;
  /** How many products the offer covers: above 1 it is a shared offer, changed in Supabase. */
  products: number;
  active: boolean;
};

/** Every product's gift (from gift offers, switched off ones included), by product slug. Never cached. */
export async function getStudioGifts(): Promise<Record<string, StudioGift>> {
  const supabase = getSupabaseAdmin();
  if (!supabase) return {};
  const { data, error } = await supabase
    .from("neoflam_offers")
    .select("slug, product_slugs, gift_product_slug, gift_name_en, gift_image, is_active")
    .eq("kind", "gift")
    .order("sort_order");
  if (error) throw new Error(`Could not load gifts: ${error.message}`);

  const gifts: Record<string, StudioGift> = {};
  for (const o of data ?? []) {
    const slugs = (o.product_slugs ?? []) as string[];
    for (const slug of slugs) {
      // A product's own offer wins over a shared one, an active one over a switched off one.
      const have = gifts[slug];
      const better = !have || (have.products > 1 && slugs.length === 1) || (!have.active && o.is_active);
      if (!better) continue;
      gifts[slug] = {
        offer: o.slug,
        giftSlug: o.gift_product_slug,
        name: o.gift_name_en ?? "Gift",
        image: o.gift_image,
        products: slugs.length,
        active: o.is_active,
      };
    }
  }
  return gifts;
}
