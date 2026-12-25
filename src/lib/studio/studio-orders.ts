import "server-only";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { expireAwaitingOrders, isOnline } from "@/lib/online-payments";
import { getStudioProducts } from "@/lib/catalog/products";
import { productSlug } from "@/lib/catalog/lid";
import type { OrderEvent, OrderStatus, PaymentStatus, StudioOrder } from "./order-types";
import type { PayMethod } from "@/lib/checkout-draft";
import type { Variant } from "@/data/variants";

/** The Studio lists this many of the latest orders. */
const LIMIT = 500;

export const ORDER_SELECT =
  "id, number, created_at, updated_at, status, locale, customer_id, first_name, last_name, phone, email, method, region, city, street, house, apartment, courier_note, " +
  "pickup_store, pickup_address, payment_method, payment_status, voucher_code, voucher_uzs, promo_code, promo_percent, promo_uzs, subtotal_uzs, delivery_uzs, total_uzs, staff_note, " +
  "neoflam_order_items (product_slug, product_name, variant, color, qty, unit_price_uzs, line_total_uzs, original_unit_price_uzs, offer_slug, is_gift, created_at), " +
  "neoflam_order_events (kind, from_value, to_value, created_at)";

export type OrderRow = {
  id: string;
  number: number;
  created_at: string;
  updated_at: string;
  status: OrderStatus;
  locale: "uz" | "ru" | "en";
  customer_id: string;
  first_name: string;
  last_name: string;
  phone: string;
  email: string;
  method: "ship" | "pickup";
  region: string | null;
  city: string | null;
  street: string | null;
  house: string | null;
  apartment: string | null;
  courier_note: string | null;
  pickup_store: string | null;
  pickup_address: string | null;
  payment_method: PayMethod;
  payment_status: PaymentStatus;
  voucher_code: string | null;
  voucher_uzs: number;
  promo_code: string | null;
  promo_percent: number | null;
  promo_uzs: number;
  subtotal_uzs: number;
  delivery_uzs: number | null;
  total_uzs: number;
  staff_note: string | null;
  neoflam_order_items: {
    product_slug: string;
    product_name: string;
    variant: Variant | null;
    color: string | null;
    qty: number;
    unit_price_uzs: number;
    line_total_uzs: number;
    original_unit_price_uzs: number | null;
    offer_slug: string | null;
    is_gift: boolean | null;
    created_at: string;
  }[];
  neoflam_order_events: { kind: OrderEvent["kind"]; from_value: string | null; to_value: string | null; created_at: string }[];
};

export type ImageLookup = { products: Map<string, string | null>; gifts: Map<string, string | null> };

/** Product photos by slug and gift photos by offer slug, for order lines (which store neither). */
export async function loadImages(): Promise<ImageLookup> {
  const supabase = getSupabaseAdmin();
  const [products, offers] = await Promise.all([
    getStudioProducts().catch(() => []),
    supabase
      ? supabase.from("neoflam_offers").select("slug, gift_image, gift_product_slug").eq("kind", "gift")
      : Promise.resolve({ data: [] as { slug: string; gift_image: string | null; gift_product_slug: string | null }[] }),
  ]);
  const byProduct = new Map(products.map((p) => [p.slug, p.image || null]));
  const gifts = new Map<string, string | null>();
  for (const o of (offers.data ?? []) as { slug: string; gift_image: string | null; gift_product_slug: string | null }[]) {
    gifts.set(o.slug, o.gift_image || (o.gift_product_slug ? (byProduct.get(o.gift_product_slug) ?? null) : null));
  }
  return { products: byProduct, gifts };
}

export function toStudioOrder(r: OrderRow, images: ImageLookup, customerOrders: number): StudioOrder {
  const items = [...r.neoflam_order_items]
    .sort((a, b) => Number(!!a.is_gift) - Number(!!b.is_gift) || a.created_at.localeCompare(b.created_at))
    .map((i) => ({
      slug: i.product_slug,
      name: i.product_name,
      image: i.is_gift
        ? (images.gifts.get(i.offer_slug ?? "") ?? null)
        : (images.products.get(productSlug(i.product_slug)) ?? null),
      variant: i.variant,
      color: i.color,
      qty: i.qty,
      unitPrice: i.unit_price_uzs,
      listPrice: i.original_unit_price_uzs && i.original_unit_price_uzs > i.unit_price_uzs ? i.original_unit_price_uzs : null,
      total: i.line_total_uzs,
      gift: !!i.is_gift,
      offer: i.offer_slug,
    }));
  return {
    number: Number(r.number),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    status: r.status,
    locale: r.locale,
    customer: {
      id: r.customer_id,
      firstName: r.first_name,
      lastName: r.last_name,
      phone: r.phone,
      email: r.email,
      orders: customerOrders,
    },
    method: r.method,
    address: {
      region: r.region,
      city: r.city,
      street: r.street,
      house: r.house,
      apartment: r.apartment,
      note: r.courier_note,
    },
    pickup: r.method === "pickup" && r.pickup_store ? { store: r.pickup_store, address: r.pickup_address } : null,
    payment: { method: r.payment_method, status: r.payment_status, online: isOnline(r.payment_method) },
    promo: r.promo_code ? { code: r.promo_code, percent: r.promo_percent, off: r.promo_uzs } : null,
    voucher: r.voucher_code ? { code: r.voucher_code, off: r.voucher_uzs } : null,
    subtotal: r.subtotal_uzs,
    offerSavings: items.reduce((n, i) => n + (i.listPrice ? (i.listPrice - i.unitPrice) * i.qty : 0), 0),
    delivery: r.delivery_uzs,
    total: r.total_uzs,
    staffNote: r.staff_note ?? "",
    items,
    events: [...(r.neoflam_order_events ?? [])]
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
      .map((e) => ({ kind: e.kind, from: e.from_value, to: e.to_value, at: e.created_at })),
  };
}

/** The latest orders, newest first, for the Studio. Never cached. */
export async function getStudioOrders(): Promise<StudioOrder[]> {
  const supabase = getSupabaseAdmin();
  if (!supabase) return [];
  await expireAwaitingOrders();
  const [res, images] = await Promise.all([
    supabase.from("neoflam_orders").select(ORDER_SELECT).order("created_at", { ascending: false }).limit(LIMIT),
    loadImages(),
  ]);
  if (res.error) throw new Error(`Could not load orders: ${res.error.message}`);
  const rows = (res.data ?? []) as unknown as OrderRow[];
  const perCustomer = await customerOrderCounts(rows.map((r) => r.customer_id));
  return rows.map((r) => toStudioOrder(r, images, perCustomer.get(r.customer_id) ?? 1));
}

/** How many orders each customer has placed in total (not only among the loaded ones). */
export async function customerOrderCounts(ids: string[]): Promise<Map<string, number>> {
  const supabase = getSupabaseAdmin();
  const counts = new Map<string, number>();
  const unique = [...new Set(ids)];
  if (!supabase || unique.length === 0) return counts;
  // In chunks, so the list of ids stays well inside a request URL.
  for (let i = 0; i < unique.length; i += 100) {
    const { data } = await supabase.from("neoflam_orders").select("customer_id").in("customer_id", unique.slice(i, i + 100));
    for (const r of data ?? []) counts.set(r.customer_id, (counts.get(r.customer_id) ?? 0) + 1);
  }
  return counts;
}

/** Orders still waiting for staff (status "new"), for the badge on the Studio's Orders tab. */
export async function countNewOrders(): Promise<number> {
  const supabase = getSupabaseAdmin();
  if (!supabase) return 0;
  const { count } = await supabase.from("neoflam_orders").select("id", { count: "exact", head: true }).eq("status", "new");
  return count ?? 0;
}

/**
 * A short fingerprint of all orders: how many there are and when the last one changed (any change
 * touches updated_at). The Studio compares it to decide whether to load the orders again.
 */
export async function ordersFingerprint(): Promise<string> {
  const supabase = getSupabaseAdmin();
  if (!supabase) return "";
  const [{ count, error }, { data: latest, error: latestError }] = await Promise.all([
    supabase.from("neoflam_orders").select("id", { count: "exact", head: true }),
    supabase.from("neoflam_orders").select("updated_at").order("updated_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  if (error || latestError) throw new Error("Could not check for new orders.");
  return `${count ?? 0}:${latest?.updated_at ?? ""}`;
}
