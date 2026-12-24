import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { Store } from "@/config/site";
import { partners } from "@/data/partners";
import { getSupabaseAdmin } from "@/lib/supabase/server";

type StoreRow = {
  slug: string;
  city_uz: string;
  city_ru: string;
  city_en: string;
  name: string;
  address: string;
  hours: string;
  lat: number | null;
  lng: number | null;
};

/**
 * Store locations. Reads the Supabase `stores` table when it is configured and
 * has rows, otherwise uses the partner shops in src/data/partners.ts.
 */
export async function getStores(): Promise<Store[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("stores");

  const supabase = getSupabaseAdmin();
  if (!supabase) return partners;

  const { data, error } = await supabase
    .from("stores")
    .select("slug, city_uz, city_ru, city_en, name, address, hours, lat, lng")
    .eq("is_active", true)
    .order("sort_order");

  if (error || !data?.length) {
    if (error) console.error("[stores] Supabase query failed:", error.message);
    return partners;
  }

  return (data as StoreRow[]).map((r) => ({
    id: r.slug,
    city: { uz: r.city_uz, ru: r.city_ru, en: r.city_en },
    name: r.name,
    branch: null,
    address: { uz: r.address, ru: r.address, en: r.address },
    hours: r.hours,
    lat: r.lat,
    lng: r.lng,
  }));
}
