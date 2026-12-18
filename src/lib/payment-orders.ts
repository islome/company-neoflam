import "server-only";
import { getSupabaseAdmin } from "@/lib/supabase/server";

/**
 * What every online payment provider (Payme, Click) does to an order the same way:
 * the amount due, marking it paid or refunded, cancelling unpaid ones after 24 hours, and the
 * product lines of the fiscal receipt.
 */

/** A Payme or Click order still unpaid this long after it was placed is cancelled. */
export const AWAIT_MS = 24 * 60 * 60 * 1000;

/** What the customer owes now, in so'm: the order total plus the delivery fee once staff set it. */
export const amountDue = (o: { total_uzs: number; delivery_uzs: number | null }) => o.total_uzs + (o.delivery_uzs ?? 0);

/** What changed on an order, so the endpoint can tell staff in Telegram once the provider has its answer. */
export type PaymentChange = { number: number; from: string; to: "paid" | "refunded" };

/**
 * Records the payment on the order, as the Studio does when staff change it. A paid order that was
 * awaiting payment becomes a new order for staff. reopen: the money arrived for an order that was
 * cancelled meanwhile (Click confirms only after taking it), so it becomes a new order again too.
 * Throws when the order can't be saved.
 */
export async function setOrderPayment(
  order: { id: string; status: string; payment_status: string },
  to: "paid" | "refunded",
  { reopen = false } = {},
) {
  const supabase = getSupabaseAdmin();
  if (!supabase) throw new Error("Supabase is not configured");
  const release = to === "paid" && (order.status === "awaiting_payment" || (reopen && order.status === "cancelled"));
  const { error } = await supabase
    .from("neoflam_orders")
    .update({ payment_status: to, ...(release ? { status: "new" } : {}) })
    .eq("id", order.id);
  if (error) throw new Error(`order not saved: ${error.message}`);
  const { error: logError } = await supabase.from("neoflam_order_events").insert([
    { order_id: order.id, kind: "payment", from_value: order.payment_status, to_value: to },
    ...(release ? [{ order_id: order.id, kind: "status", from_value: order.status, to_value: "new" }] : []),
  ]);
  if (logError) console.error("[payments] order history not saved:", logError.message);
}

/**
 * Cancels online orders still unpaid 24 hours after they were placed, unless a payment is in progress
 * (a Payme payment created, or a Click payment prepared within the last hour). Runs whenever orders are
 * read (Studio, the customer's pages, the providers' calls), so no scheduler is needed. Never throws.
 */
export async function expireAwaitingOrders() {
  const supabase = getSupabaseAdmin();
  if (!supabase) return;
  try {
    const cutoff = new Date(Date.now() - AWAIT_MS).toISOString();
    const { data: stale, error } = await supabase
      .from("neoflam_orders")
      .select("id")
      .eq("status", "awaiting_payment")
      .eq("payment_status", "unpaid")
      .lt("created_at", cutoff)
      .limit(100);
    if (error || !stale?.length) return;
    const staleIds = stale.map((o) => o.id as string);
    const [payme, click] = await Promise.all([
      supabase.from("neoflam_payme_transactions").select("order_id").in("order_id", staleIds).in("state", [1, 2]),
      supabase
        .from("neoflam_click_transactions")
        .select("order_id")
        .in("order_id", staleIds)
        .eq("state", 0)
        .gt("created_at", new Date(Date.now() - 60 * 60 * 1000).toISOString()),
    ]);
    const skip = new Set([...(payme.data ?? []), ...(click.data ?? [])].map((t) => t.order_id as string));
    const ids = staleIds.filter((id) => !skip.has(id));
    if (!ids.length) return;
    const { data: done, error: updateError } = await supabase
      .from("neoflam_orders")
      .update({ status: "cancelled" })
      .in("id", ids)
      .eq("status", "awaiting_payment")
      .select("id");
    if (updateError || !done?.length) return;
    await supabase
      .from("neoflam_order_events")
      .insert(done.map((o) => ({ order_id: o.id, kind: "status", from_value: "awaiting_payment", to_value: "cancelled" })));
  } catch (e) {
    console.error("[payments] expiring unpaid orders failed:", e instanceof Error ? e.message : JSON.stringify(e));
  }
}

export type ReceiptLine = {
  title: string;
  /** Per unit, in tiyin. */
  unitPrice: number;
  qty: number;
  /** unitPrice × qty, in tiyin. */
  lineTotal: number;
  /** This line's share of the promo and voucher, in tiyin. */
  discount: number;
  mxik: string;
  packageCode: string;
  vatPercent: number;
};

/**
 * The bought products as fiscal receipt lines (free gifts left out). Null, with a warning in the log,
 * while a product has no MXIK, package code or VAT yet: the receipt is then made without them.
 */
export async function receiptLines(
  order: { id: string; number: number; promo_uzs: number; voucher_uzs: number },
  provider: string,
): Promise<ReceiptLine[] | null> {
  const supabase = getSupabaseAdmin();
  if (!supabase) throw new Error("Supabase is not configured");
  const { data: items, error } = await supabase
    .from("neoflam_order_items")
    .select("product_slug, product_name, qty, unit_price_uzs, line_total_uzs, is_gift")
    .eq("order_id", order.id)
    .order("created_at");
  if (error || !items) throw new Error("order items not loaded");
  const lines = items.filter((i) => !i.is_gift && i.line_total_uzs > 0);
  if (lines.length === 0) return null;
  const { data: fiscal, error: fiscalError } = await supabase
    .from("products")
    .select("slug, mxik_code, package_code, vat_percent")
    .in("slug", lines.map((l) => l.product_slug));
  if (fiscalError) throw new Error("fiscal codes not loaded");
  const bySlug = new Map((fiscal ?? []).map((f) => [f.slug as string, f]));
  const missing = lines.filter((l) => {
    const f = bySlug.get(l.product_slug);
    return !f?.mxik_code || !f.package_code || f.vat_percent === null;
  });
  if (missing.length > 0) {
    console.warn(
      `[${provider}] order ${order.number}: no fiscal receipt lines, fill MXIK / package code / VAT in the Studio for:`,
      missing.map((m) => m.product_slug).join(", "),
    );
    return null;
  }

  // The promo and voucher come off the whole order; share them out over the lines so every line and
  // the total still add up to what the customer pays.
  const off = (order.promo_uzs + order.voucher_uzs) * 100;
  const subtotal = lines.reduce((n, l) => n + l.line_total_uzs * 100, 0);
  let given = 0;
  return lines.map((l, i) => {
    const lineTotal = l.line_total_uzs * 100;
    const share = i === lines.length - 1 ? off - given : Math.floor((off * lineTotal) / subtotal);
    given += share;
    const f = bySlug.get(l.product_slug)!;
    return {
      title: String(l.product_name),
      unitPrice: l.unit_price_uzs * 100,
      qty: l.qty,
      lineTotal,
      discount: Math.min(lineTotal, share),
      mxik: f.mxik_code as string,
      packageCode: f.package_code as string,
      vatPercent: Number(f.vat_percent),
    };
  });
}
