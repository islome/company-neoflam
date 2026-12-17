"use server";

import { getProducts } from "@/lib/catalog/products";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import type { Variant } from "@/data/variants";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_ORDERS = 30;

export type OrderStatus = "new" | "confirmed" | "ready_for_pickup" | "shipped" | "completed" | "cancelled";

export type MyOrderItem = {
  slug: string;
  name: string;
  image: string | null;
  variant: Variant | null;
  color: string | null;
  qty: number;
  total: number;
  gift: boolean;
};

export type MyOrder = {
  number: number;
  createdAt: string;
  status: OrderStatus;
  method: "ship" | "pickup";
  /** Courier city and street, or the pickup store's address. */
  place: string | null;
  total: number;
  /** null while the delivery fee is still to be set. */
  delivery: number | null;
  paid: boolean;
  items: MyOrderItem[];
};

/** `since`: date of the first order found, shown as "customer since". */
export type MyAccount = { name: string | null; since: string | null; orders: MyOrder[] };

const ORDER_FIELDS =
  "number, created_at, status, method, city, street, house, pickup_address, total_uzs, delivery_uzs, payment_status, first_name, last_name, " +
  "neoflam_order_items (product_slug, product_name, variant, color, qty, line_total_uzs, is_gift, created_at)";

type Row = {
  number: number;
  created_at: string;
  status: OrderStatus;
  method: "ship" | "pickup";
  city: string | null;
  street: string | null;
  house: string | null;
  pickup_address: string | null;
  total_uzs: number;
  delivery_uzs: number | null;
  payment_status: string;
  first_name: string;
  last_name: string;
  neoflam_order_items: {
    product_slug: string;
    product_name: string;
    variant: Variant | null;
    color: string | null;
    qty: number;
    line_total_uzs: number;
    is_gift: boolean | null;
    created_at: string;
  }[];
};

/**
 * The orders placed from this browser, newest first, and the customer's name from the latest one.
 * There are no accounts yet: the browser's anonymous device id is the key. An order is found when it
 * carries that id, or when it belongs to a customer this device's saved bag or favourites were tied to
 * at checkout (orders placed before orders stored the device id).
 */
export async function getMyOrders(deviceId: string): Promise<MyAccount> {
  const empty: MyAccount = { name: null, since: null, orders: [] };
  const supabase = getSupabaseAdmin();
  if (!supabase || typeof deviceId !== "string" || !UUID.test(deviceId)) return empty;

  try {
    const [bag, favs] = await Promise.all([
      supabase.from("neoflam_bag_items").select("customer_id").eq("device_id", deviceId).not("customer_id", "is", null),
      supabase.from("neoflam_favorites").select("customer_id").eq("device_id", deviceId).not("customer_id", "is", null),
    ]);
    const customers = [
      ...new Set([...(bag.data ?? []), ...(favs.data ?? [])].map((r) => String(r.customer_id)).filter((id) => UUID.test(id))),
    ];

    const filters = [`device_id.eq.${deviceId}`];
    if (customers.length) filters.push(`customer_id.in.(${customers.join(",")})`);
    let res = await supabase
      .from("neoflam_orders")
      .select(ORDER_FIELDS)
      .or(filters.join(","))
      .order("created_at", { ascending: false })
      .limit(MAX_ORDERS);
    // Until the device_id column exists (migration 20261219000000), fall back to the customer link alone.
    if (res.error && customers.length) {
      res = await supabase
        .from("neoflam_orders")
        .select(ORDER_FIELDS)
        .in("customer_id", customers)
        .order("created_at", { ascending: false })
        .limit(MAX_ORDERS);
    }
    if (res.error) throw res.error;
    const rows = (res.data ?? []) as unknown as Row[];
    if (rows.length === 0) return empty;

    const images = new Map((await getProducts()).map((p) => [p.slug, p.image]));
    const orders = rows.map<MyOrder>((r) => ({
      number: Number(r.number),
      createdAt: r.created_at,
      status: r.status,
      method: r.method,
      place:
        r.method === "pickup"
          ? r.pickup_address
          : [r.city, [r.street, r.house].filter(Boolean).join(" ")].filter(Boolean).join(", ") || null,
      // Once staff set the delivery fee (Studio → Orders), the customer's total includes it.
      total: r.total_uzs + (r.delivery_uzs ?? 0),
      delivery: r.delivery_uzs,
      paid: r.payment_status === "paid",
      items: [...r.neoflam_order_items]
        .sort((a, b) => Number(!!a.is_gift) - Number(!!b.is_gift) || a.created_at.localeCompare(b.created_at))
        .map((i) => ({
          slug: i.product_slug,
          name: i.product_name,
          image: i.is_gift ? null : (images.get(i.product_slug) ?? null),
          variant: i.variant,
          color: i.color,
          qty: i.qty,
          total: i.line_total_uzs,
          gift: !!i.is_gift,
        })),
    }));
    const latest = rows[0];
    return {
      name: `${latest.first_name} ${latest.last_name}`.trim() || null,
      since: rows[rows.length - 1].created_at,
      orders,
    };
  } catch (e) {
    console.error("[account] getMyOrders failed:", e instanceof Error ? e.message : JSON.stringify(e));
    return empty;
  }
}
