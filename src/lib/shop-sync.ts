"use server";

import { getDictionary } from "@/i18n/get-dictionary";
import { sellable } from "@/lib/catalog/lid";
import { getProducts } from "@/lib/catalog/products";
import { getSupabaseAdmin } from "@/lib/supabase/server";

/** Same caps as the bag in shop-store.ts (a client module, so its constants can't be imported here). */
const MAX_QTY = 10;
const MAX_LINES = 50;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type BagLine = { slug: string; variant: number | null; color?: string; qty: number };

/**
 * Mirrors one browser's bag and favourites into neoflam_bag_items / neoflam_favorites.
 * Unknown products, sizes and colours are dropped, so only real catalog items are stored.
 * Best effort: the shop keeps working from localStorage if this fails.
 */
export async function syncShop(deviceId: string, bag: BagLine[], favorites: string[]): Promise<void> {
  const supabase = getSupabaseAdmin();
  if (!supabase || typeof deviceId !== "string" || !UUID.test(deviceId)) return;

  const [catalog, uz] = await Promise.all([getProducts(), getDictionary("uz")]);
  const products = sellable(catalog, uz.detail);

  const lines = (Array.isArray(bag) ? bag : []).slice(0, MAX_LINES).flatMap((raw) => {
    const product = products.get(String(raw?.slug));
    const qty = Math.trunc(Number(raw?.qty));
    if (!product || !(qty >= 1 && qty <= MAX_QTY)) return [];
    const variant = typeof raw.variant === "number" && product.variants?.[raw.variant] ? raw.variant : null;
    const color =
      typeof raw.color === "string" && (product.colors as string[]).includes(raw.color) ? raw.color : null;
    return [{ slug: product.slug, variant, color, qty }];
  });

  const favs = [...new Set((Array.isArray(favorites) ? favorites : []).map(String))]
    .filter((s) => products.has(s))
    .slice(0, MAX_LINES);

  const { error } = await supabase.rpc("neoflam_sync_shop", {
    p_device: deviceId,
    p_bag: lines,
    p_favorites: favs,
  });
  if (error) console.error("[shop] sync failed:", error.message);
}
