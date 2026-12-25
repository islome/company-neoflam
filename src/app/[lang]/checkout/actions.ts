"use server";

import { after } from "next/server";
import { codes } from "@/config/promo-codes";
import { hasLocale, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { getProducts } from "@/lib/catalog/products";
import { sellable } from "@/lib/catalog/lid";
import { getStores } from "@/lib/stores";
import { storeTitle } from "@/data/partners";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { notifyNewOrder } from "@/lib/telegram";
import { checkoutUrl, isOnline } from "@/lib/online-payments";
import type { BagItem } from "@/lib/shop-store";
import type { Product } from "@/data/catalog";
import {
  type AppliedCode,
  type Draft,
  type PayMethod,
  applyCodes,
  emptyDraft,
  payMethods,
  phoneDigits,
  validate,
} from "@/lib/checkout-draft";

/** Same cap as the bag (shop-store is a client module, so its constant can't be imported here). */
const MAX_QTY = 10;

const normalize = (s: string) => s.replace(/\s+/g, "").toUpperCase();

/** Looks a gift voucher or promo code up on the server. */
export async function checkCode(kind: AppliedCode["kind"], input: string): Promise<AppliedCode | null> {
  const code = normalize(String(input ?? "")).slice(0, 64);
  if (!code || (kind !== "voucher" && kind !== "promo")) return null;
  const hit = codes.find((c) => c.kind === kind && normalize(c.code) === code);
  if (!hit) return null;
  return hit.kind === "promo"
    ? { code: hit.code, kind: "promo", percent: hit.percent }
    : { code: hit.code, kind: "voucher", amount: hit.amount };
}

export type PlaceError = "invalid" | "empty" | "unpriced" | "soldOut" | "terms" | "code" | "unavailable" | "failed";
/** payUrl: Payme's or Click's payment page, when the customer chose one and it is connected. */
export type PlaceResult = { ok: true; number: number; payUrl?: string } | { ok: false; error: PlaceError };

/** Rebuild the draft from whatever the browser sent: known fields only, trimmed and length-capped. */
function cleanDraft(raw: unknown): Draft {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const text = (k: keyof Draft, max = 200) => (typeof r[k] === "string" ? (r[k] as string).trim().slice(0, max) : "");
  return {
    ...emptyDraft,
    method: r.method === "pickup" ? "pickup" : "ship",
    firstName: text("firstName", 80),
    lastName: text("lastName", 80),
    phone: phoneDigits(text("phone", 20)),
    email: text("email", 120),
    region: text("region", 40) as Draft["region"],
    city: text("city", 120),
    street: text("street"),
    house: text("house", 20),
    apartment: text("apartment"),
    note: text("note"),
    payment: payMethods.includes(r.payment as PayMethod) ? (r.payment as PayMethod) : "",
  };
}

const codeOf = (raw: unknown) =>
  raw && typeof raw === "object" && typeof (raw as { code?: unknown }).code === "string"
    ? (raw as { code: string }).code
    : null;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Saves an order from the checkout. Nothing from the browser is trusted: the form is validated again,
 * prices come from the products table, codes are looked up again and the pickup store must exist.
 */
export async function placeOrder(input: {
  lang: Locale;
  draft: Draft;
  bag: BagItem[];
  pickup: string | null;
  /** This browser's anonymous id, so its saved bag and favourites can be tied to the customer. */
  device?: string | null;
  /** The customer ticked "I accept the public offer and the personal data policy". Required. */
  agreed?: boolean;
}): Promise<PlaceResult> {
  const supabase = getSupabaseAdmin();
  if (!supabase) return { ok: false, error: "unavailable" };

  if (input?.agreed !== true) return { ok: false, error: "terms" };
  const lang = hasLocale(String(input?.lang)) ? input.lang : "uz";
  const d = cleanDraft(input?.draft);
  const [products, stores, uz] = await Promise.all([getProducts(), getStores(), getDictionary("uz")]);

  const store = d.method === "pickup" ? (stores.find((s) => s.id === input?.pickup) ?? null) : null;
  if (Object.keys(validate(d, store?.id ?? null)).length > 0 || !d.payment) return { ok: false, error: "invalid" };
  if (d.method === "ship" && !(d.region in uz.checkout.regions)) return { ok: false, error: "invalid" };

  // Items, priced on the server. Lids sold separately are lines of their own, named in Uzbek for staff like gifts are.
  const bySlug = sellable(products, uz.detail);
  const bag = Array.isArray(input?.bag) ? input.bag.slice(0, 50) : [];
  const items = [];
  for (const raw of bag) {
    const product = bySlug.get(String(raw?.slug));
    if (!product) return { ok: false, error: "invalid" };
    if (product.price === null) return { ok: false, error: "unpriced" };
    if (product.inStock === false) return { ok: false, error: "soldOut" };
    const qty = Math.trunc(Number(raw.qty));
    if (!(qty >= 1 && qty <= MAX_QTY)) return { ok: false, error: "invalid" };
    const vi = typeof raw.variant === "number" && product.variants?.[raw.variant] ? raw.variant : null;
    const color = typeof raw.color === "string" && (product.colors as string[]).includes(raw.color) ? raw.color : null;
    items.push({
      product_slug: product.slug,
      product_name: product.name,
      variant_index: vi,
      variant: vi === null ? null : product.variants![vi],
      color,
      qty,
      unit_price_uzs: product.price,
      line_total_uzs: product.price * qty,
      offer_slug: product.offer?.slug ?? null,
      original_unit_price_uzs: product.listPrice ?? null,
      is_gift: false,
    });
  }
  if (items.length === 0) return { ok: false, error: "empty" };

  // Free gifts from running offers: one per item bought, as their own 0 so‘m lines so staff pack them.
  const gifts = new Map<string, { offer: NonNullable<Product["offer"]>; qty: number }>();
  for (const i of items) {
    const offer = bySlug.get(i.product_slug)?.offer;
    if (offer?.kind !== "gift" || !offer.gift) continue;
    const g = gifts.get(offer.slug) ?? { offer, qty: 0 };
    g.qty += i.qty;
    gifts.set(offer.slug, g);
  }
  for (const { offer, qty: total } of gifts.values()) {
    // Order lines hold 1 to 10, so a bigger gift count is split over several lines.
    for (let left = total; left > 0; left -= MAX_QTY) items.push({
      product_slug: `gift:${offer.slug}`,
      product_name: offer.gift!.name.uz,
      variant_index: null,
      variant: null,
      color: null,
      qty: Math.min(left, MAX_QTY),
      unit_price_uzs: 0,
      line_total_uzs: 0,
      offer_slug: offer.slug,
      original_unit_price_uzs: null,
      is_gift: true,
    });
  }
  const subtotal = items.reduce((n, i) => n + i.line_total_uzs, 0);

  // Codes are looked up again; one that no longer exists stops the order rather than silently changing the total.
  const voucherCode = codeOf(input?.draft?.voucher);
  const promoCode = codeOf(input?.draft?.promo);
  const voucher = voucherCode ? await checkCode("voucher", voucherCode) : null;
  const promo = promoCode ? await checkCode("promo", promoCode) : null;
  if ((voucherCode && !voucher) || (promoCode && !promo)) return { ok: false, error: "code" };
  const { promoOff, voucherOff, total } = applyCodes(subtotal, promo, voucher);

  try {
    const { data: customer, error: customerError } = await supabase
      .from("neoflam_customers")
      .upsert(
        { phone: d.phone, first_name: d.firstName, last_name: d.lastName, email: d.email },
        { onConflict: "phone" },
      )
      .select("id")
      .single();
    if (customerError || !customer) throw customerError;

    const ship = d.method === "ship";
    // Payme / Click orders wait for the payment: staff see them (and Telegram hears of them) once they're paid.
    const online = isOnline(d.payment) ? d.payment : null;
    const awaiting = online !== null && total > 0;
    const { data: order, error: orderError } = await supabase
      .from("neoflam_orders")
      .insert({
        customer_id: customer.id,
        locale: lang,
        first_name: d.firstName,
        last_name: d.lastName,
        phone: d.phone,
        email: d.email,
        method: d.method,
        region: ship ? uz.checkout.regions[d.region as keyof typeof uz.checkout.regions] : null,
        city: ship ? d.city : null,
        street: ship ? d.street : null,
        apartment: ship ? d.apartment : null,
        house: ship ? d.house : null,
        courier_note: ship && d.note ? d.note : null,
        pickup_store: store?.id ?? null,
        pickup_address: store ? `${storeTitle(store, "uz")}, ${store.address.uz}, ${store.city.uz}` : null,
        payment_method: d.payment,
        voucher_code: voucher?.code ?? null,
        voucher_uzs: voucherOff,
        promo_code: promo?.code ?? null,
        promo_percent: promo?.kind === "promo" ? promo.percent : null,
        promo_uzs: promoOff,
        subtotal_uzs: subtotal,
        delivery_uzs: ship ? null : 0,
        total_uzs: total,
        terms_accepted_at: new Date().toISOString(),
        ...(awaiting ? { status: "awaiting_payment" } : {}),
      })
      .select("id, number")
      .single();
    if (orderError || !order) throw orderError;

    const { error: itemsError } = await supabase
      .from("neoflam_order_items")
      .insert(items.map((i) => ({ ...i, order_id: order.id })));
    if (itemsError) {
      // Don't leave an order without its items behind.
      await supabase.from("neoflam_orders").delete().eq("id", order.id);
      throw itemsError;
    }

    // Tie the order and this browser's saved bag and favourites to the device (the profile page lists
    // its orders by it) and to the customer. Best effort: the order is already in.
    const device = typeof input?.device === "string" && UUID.test(input.device) ? input.device : null;
    if (device) {
      const link = await Promise.all([
        supabase.from("neoflam_orders").update({ device_id: device }).eq("id", order.id),
        supabase.from("neoflam_bag_items").update({ customer_id: customer.id }).eq("device_id", device),
        supabase.from("neoflam_favorites").update({ customer_id: customer.id }).eq("device_id", device),
      ]);
      for (const r of link) if (r.error) console.error("[checkout] linking saved items failed:", r.error.message);
    }

    // Tell staff in Telegram once the customer has their answer, so a slow Telegram never holds up the checkout.
    const number = Number(order.number);
    // Online orders: the full message goes to Telegram when the payment is confirmed instead.
    if (!awaiting) after(() => notifyNewOrder(number));
    // Straight on to Payme's / Click's page to pay. Nothing to pay (a voucher covered it all) means no page.
    const payUrl = awaiting && online ? checkoutUrl(online, { number, total_uzs: total, delivery_uzs: ship ? null : 0 }, lang) : undefined;
    return { ok: true, number, payUrl };
  } catch (e) {
    console.error("[checkout] placeOrder failed:", e instanceof Error ? e.message : JSON.stringify(e));
    return { ok: false, error: "failed" };
  }
}
