"use server";

import { getProducts } from "@/lib/catalog/products";
import { productSlug } from "@/lib/catalog/lid";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { hasLocale, type Locale } from "@/i18n/config";
import { checkoutUrl, expireAwaitingOrders, isOnline, type OnlineMethod } from "@/lib/online-payments";
import type { Variant } from "@/data/variants";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_ORDERS = 30;

export type OrderStatus = "awaiting_payment" | "new" | "confirmed" | "ready_for_pickup" | "shipped" | "completed" | "cancelled";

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
  /** Placed with Payme or Click and not paid yet: the customer can (still) pay it on that page. Null otherwise. */
  payOnline: OnlineMethod | null;
  items: MyOrderItem[];
};

/** `since`: date of the first order found, shown as "customer since". */
export type MyAccount = { name: string | null; since: string | null; orders: MyOrder[] };

const ORDER_FIELDS =
  "number, created_at, status, method, city, street, house, pickup_address, total_uzs, delivery_uzs, payment_method, payment_status, first_name, last_name, " +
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
  payment_method: string;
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
    await expireAwaitingOrders();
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
      payOnline:
        r.payment_status === "unpaid" &&
        r.status !== "cancelled" &&
        r.total_uzs + (r.delivery_uzs ?? 0) > 0 &&
        isOnline(r.payment_method)
          ? r.payment_method
          : null,
      items: [...r.neoflam_order_items]
        .sort((a, b) => Number(!!a.is_gift) - Number(!!b.is_gift) || a.created_at.localeCompare(b.created_at))
        .map((i) => ({
          slug: i.product_slug,
          name: i.product_name,
          image: i.is_gift ? null : (images.get(productSlug(i.product_slug)) ?? null),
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

/**
 * The Payme or Click payment page for one of this browser's unpaid online orders (the customer left
 * before paying, or came back later). Null when the order isn't theirs or can't be paid now.
 */
export async function payLink(number: number, deviceId: string, lang: Locale): Promise<string | null> {
  const mine = (await getMyOrders(deviceId)).orders.find((o) => o.number === number && o.payOnline);
  if (!mine?.payOnline) return null;
  return checkoutUrl(
    mine.payOnline,
    { number: mine.number, total_uzs: mine.total - (mine.delivery ?? 0), delivery_uzs: mine.delivery },
    hasLocale(String(lang)) ? lang : "uz",
  );
}

export type PaymentResult = {
  state: "paid" | "awaiting" | "cancelled" | "refunded";
  number: number;
  total: number;
  method: "ship" | "pickup";
  payOnline: OnlineMethod | null;
};

/**
 * How the payment for one of this browser's orders stands, for the page Payme or Click sends the customer back to.
 * Null when the order wasn't placed from this browser (order numbers are guessable, so nothing is shown).
 * One small query, as the page asks again every few seconds while the payment is confirmed.
 */
export async function paymentResult(number: number, deviceId: string): Promise<PaymentResult | null> {
  const supabase = getSupabaseAdmin();
  if (!supabase || !Number.isSafeInteger(number) || typeof deviceId !== "string" || !UUID.test(deviceId)) return null;
  const { data: o } = await supabase
    .from("neoflam_orders")
    .select("number, status, method, payment_method, payment_status, total_uzs, delivery_uzs, created_at")
    .eq("number", number)
    .eq("device_id", deviceId)
    .maybeSingle();
  if (!o) return null;
  const total = o.total_uzs + (o.delivery_uzs ?? 0);
  // Past its 24 hours it's as good as cancelled (the next Studio or orders visit cancels it for real).
  const expired = o.status === "awaiting_payment" && Date.now() - Date.parse(o.created_at) > 24 * 60 * 60 * 1000;
  const cancelled = o.status === "cancelled" || expired;
  return {
    state: o.payment_status === "paid" ? "paid" : o.payment_status === "refunded" ? "refunded" : cancelled ? "cancelled" : "awaiting",
    number: Number(o.number),
    total,
    method: o.method,
    payOnline: o.payment_status === "unpaid" && !cancelled && total > 0 && isOnline(o.payment_method) ? o.payment_method : null,
  };
}
