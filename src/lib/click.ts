import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { site } from "@/config/site";
import type { Locale } from "@/i18n/config";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { amountDue, expireAwaitingOrders, receiptLines, setOrderPayment, type PaymentChange } from "@/lib/payment-orders";

/**
 * Click (SHOP API, https://docs.click.uz).
 *
 * 1. After an order with "Click" is placed, the customer is sent to Click's page (clickCheckoutUrl).
 * 2. Click calls /api/click twice: Prepare (can this order be paid, for this amount?) and Complete
 *    (the money was taken, or the payment failed). Each call is signed with the secret key (MD5).
 * 3. Once paid, the fiscal receipt lines are sent to Click (Merchant API, ofd_data/submit_items).
 *
 * Refunds are made in the Click cabinet; Click doesn't tell the site, so staff mark the order
 * Refunded in the Studio.
 *
 * Settings, in .env.local and Vercel (Click stays off until the first four are set):
 *   CLICK_SERVICE_ID        service ID
 *   CLICK_MERCHANT_ID       merchant ID
 *   CLICK_MERCHANT_USER_ID  merchant user ID (for sending receipts)
 *   CLICK_SECRET_KEY        secret key
 *   CLICK_TIN               the seller's TIN (STIR, 9 digits), sent with each receipt line
 */

const env = (k: string) => process.env[k]?.trim() || "";
const serviceId = () => env("CLICK_SERVICE_ID");
const secretKey = () => env("CLICK_SECRET_KEY");

/** Whether customers can pay with Click on the site. */
export const clickEnabled = () =>
  Boolean(serviceId() && env("CLICK_MERCHANT_ID") && env("CLICK_MERCHANT_USER_ID") && secretKey());

/** Click's payment page for an order. Afterwards the customer comes back to /[lang]/payment/[number]. */
export function clickCheckoutUrl(order: { number: number; total_uzs: number; delivery_uzs: number | null }, lang: Locale) {
  const params = new URLSearchParams({
    service_id: serviceId(),
    merchant_id: env("CLICK_MERCHANT_ID"),
    amount: amountDue(order).toFixed(2),
    transaction_param: String(order.number),
    return_url: `${site.url}/${lang}/payment/${order.number}`,
  });
  return `https://my.click.uz/services/pay?${params}`;
}

// ---------------------------------------------------------------------------------------------------------
// Click's calls to /api/click

/** Click's own codes for our answers. */
const ERR = {
  ok: [0, "Success"],
  sign: [-1, "SIGN CHECK FAILED!"],
  amount: [-2, "Incorrect parameter amount"],
  action: [-3, "Action not found"],
  paid: [-4, "Already paid"],
  noOrder: [-5, "User does not exist"],
  noTx: [-6, "Transaction does not exist"],
  update: [-7, "Failed to update user"],
  request: [-8, "Error in request from click"],
  cancelled: [-9, "Transaction cancelled"],
} as const;
type Err = (typeof ERR)[keyof typeof ERR];

const md5 = (s: string) => createHash("md5").update(s).digest("hex");
function sameHex(a: string, b: string) {
  const x = Buffer.from(a.toLowerCase());
  const y = Buffer.from(b.toLowerCase());
  return x.length === y.length && timingSafeEqual(x, y);
}

const ORDER_COLUMNS = "id, number, status, payment_status, total_uzs, delivery_uzs, promo_uzs, voucher_uzs";
type Order = {
  id: string;
  number: number;
  status: string;
  payment_status: string;
  total_uzs: number;
  delivery_uzs: number | null;
  promo_uzs: number;
  voucher_uzs: number;
};

/**
 * Answers one call from Click. Always HTTP 200 with JSON, as Click expects.
 * Returns the order payment change and the payment to send a receipt for, so the route can do both
 * after the answer has gone out.
 */
export async function handleClickRequest(
  request: Request,
): Promise<{ body: Record<string, unknown>; changes: PaymentChange[]; receiptFor: number | null }> {
  const changes: PaymentChange[] = [];
  let form: URLSearchParams;
  try {
    form = new URLSearchParams(await request.text());
  } catch {
    return { body: answer(ERR.request), changes, receiptFor: null };
  }
  const f = (k: string) => form.get(k) ?? "";
  // Echoed back as Click sent them: its transaction id as a number, the order number as text.
  const ids = { click_trans_id: Number(f("click_trans_id")) || f("click_trans_id"), merchant_trans_id: f("merchant_trans_id") };
  const reply = (e: Err, extra: Record<string, unknown> = {}) => ({ ...ids, ...extra, ...answer(e) });

  const secret = secretKey();
  if (!clickEnabled() || !secret) return { body: reply(ERR.sign), changes, receiptFor: null };

  const action = f("action");
  const prepareId = f("merchant_prepare_id");
  const signed =
    action === "1"
      ? md5(f("click_trans_id") + f("service_id") + secret + f("merchant_trans_id") + prepareId + f("amount") + action + f("sign_time"))
      : md5(f("click_trans_id") + f("service_id") + secret + f("merchant_trans_id") + f("amount") + action + f("sign_time"));
  if (!sameHex(signed, f("sign_string"))) return { body: reply(ERR.sign), changes, receiptFor: null };
  if (f("service_id") !== serviceId()) return { body: reply(ERR.request), changes, receiptFor: null };

  const clickTransId = Number(f("click_trans_id"));
  const paydocId = Number(f("click_paydoc_id"));
  const amount = Number(f("amount"));
  if (!Number.isSafeInteger(clickTransId) || !Number.isSafeInteger(paydocId) || !Number.isFinite(amount) || amount <= 0) {
    return { body: reply(ERR.request), changes, receiptFor: null };
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) return { body: reply(ERR.update), changes, receiptFor: null };

  try {
    if (action === "0") {
      await expireAwaitingOrders();
      // The same Click payment asking again gets the same answer.
      const { data: again } = await supabase
        .from("neoflam_click_transactions")
        .select("id, state")
        .eq("click_trans_id", clickTransId)
        .maybeSingle();
      if (again) {
        if (again.state === -1) return { body: reply(ERR.cancelled), changes, receiptFor: null };
        if (again.state === 1) return { body: reply(ERR.paid), changes, receiptFor: null };
        return { body: reply(ERR.ok, { merchant_prepare_id: Number(again.id) }), changes, receiptFor: null };
      }

      const order = await findOrder(f("merchant_trans_id"));
      if (!order) return { body: reply(ERR.noOrder), changes, receiptFor: null };
      if (order.payment_status !== "unpaid") return { body: reply(ERR.paid), changes, receiptFor: null };
      if (order.status === "cancelled") return { body: reply(ERR.cancelled), changes, receiptFor: null };
      if (Math.abs(amount - amountDue(order)) >= 0.01) return { body: reply(ERR.amount), changes, receiptFor: null };

      const { data: tx, error } = await supabase
        .from("neoflam_click_transactions")
        .insert({ click_trans_id: clickTransId, click_paydoc_id: paydocId, order_id: order.id, amount: Math.round(amount * 100) })
        .select("id")
        .single();
      if (error || !tx) throw new Error(error?.message ?? "payment not saved");
      return { body: reply(ERR.ok, { merchant_prepare_id: Number(tx.id) }), changes, receiptFor: null };
    }

    if (action === "1") {
      const { data: tx } = await supabase
        .from("neoflam_click_transactions")
        .select("id, order_id, state, amount, click_trans_id")
        .eq("id", Number(prepareId))
        .maybeSingle();
      if (!tx || Number(tx.click_trans_id) !== clickTransId) return { body: reply(ERR.noTx), changes, receiptFor: null };
      const confirm = { merchant_confirm_id: Number(tx.id) };
      if (tx.state === 1) return { body: reply(ERR.paid, confirm), changes, receiptFor: null };
      if (tx.state === -1) return { body: reply(ERR.cancelled, confirm), changes, receiptFor: null };

      // Click says the payment failed (card declined, customer gave up…): cancel it on our side too.
      if (Number(f("error")) < 0) {
        await supabase.from("neoflam_click_transactions").update({ state: -1, completed_at: new Date().toISOString() }).eq("id", tx.id);
        return { body: reply(ERR.cancelled, confirm), changes, receiptFor: null };
      }
      if (Math.round(amount * 100) !== Number(tx.amount)) return { body: reply(ERR.amount, confirm), changes, receiptFor: null };

      const { data: order, error: orderError } = await supabase.from("neoflam_orders").select(ORDER_COLUMNS).eq("id", tx.order_id).single();
      if (orderError || !order) return { body: reply(ERR.noOrder, confirm), changes, receiptFor: null };
      if (order.payment_status === "paid") return { body: reply(ERR.paid, confirm), changes, receiptFor: null };

      const { error } = await supabase
        .from("neoflam_click_transactions")
        .update({ state: 1, completed_at: new Date().toISOString() })
        .eq("id", tx.id)
        .eq("state", 0);
      // Another Click payment for this order went through first.
      if (error?.code === "23505") return { body: reply(ERR.paid, confirm), changes, receiptFor: null };
      if (error) throw new Error(error.message);
      // The money is taken: the order is paid even if it had been cancelled meanwhile (it becomes new again).
      await setOrderPayment(order, "paid", { reopen: true });
      changes.push({ number: Number(order.number), from: order.payment_status, to: "paid" });
      return { body: reply(ERR.ok, confirm), changes, receiptFor: Number(tx.id) };
    }

    return { body: reply(ERR.action), changes, receiptFor: null };
  } catch (e) {
    console.error("[click] failed:", e instanceof Error ? e.message : JSON.stringify(e));
    return { body: reply(ERR.update), changes, receiptFor: null };
  }
}

const answer = ([error, error_note]: Err) => ({ error, error_note });

async function findOrder(raw: string): Promise<Order | null> {
  const number = Number(raw);
  if (!Number.isSafeInteger(number) || number <= 0) return null;
  const supabase = getSupabaseAdmin();
  const { data } = await supabase!.from("neoflam_orders").select(ORDER_COLUMNS).eq("number", number).maybeSingle();
  return data ? { ...(data as Order), number: Number(data.number) } : null;
}

// ---------------------------------------------------------------------------------------------------------
// Fiscal receipt, sent after a payment (Merchant API)

/** Merchant API sign-in header: merchant_user_id:sha1(timestamp + secret_key):timestamp. */
function merchantAuth() {
  const timestamp = Math.floor(Date.now() / 1000);
  const digest = createHash("sha1").update(`${timestamp}${secretKey()}`).digest("hex");
  return `${env("CLICK_MERCHANT_USER_ID")}:${digest}:${timestamp}`;
}

/**
 * Sends the paid order's product lines to Click for the fiscal receipt and notes the outcome on the
 * payment ("sent", or why not). Never throws: the payment itself is already recorded.
 */
export async function sendClickReceipt(clickTxId: number) {
  const supabase = getSupabaseAdmin();
  if (!supabase) return;
  const note = (receipt: string) => supabase.from("neoflam_click_transactions").update({ receipt }).eq("id", clickTxId);
  try {
    const { data: tx } = await supabase
      .from("neoflam_click_transactions")
      .select("id, click_paydoc_id, order_id, amount")
      .eq("id", clickTxId)
      .single();
    if (!tx) return;
    const { data: order } = await supabase.from("neoflam_orders").select(ORDER_COLUMNS).eq("id", tx.order_id).single();
    if (!order) return;
    const lines = await receiptLines({ ...order, number: Number(order.number) }, "click");
    if (!lines) return void (await note("skipped: a product has no MXIK / package code / VAT"));
    const tin = env("CLICK_TIN");
    const items = lines.map((l) => {
      const price = l.lineTotal - l.discount;
      return {
        Name: l.title.slice(0, 63),
        SPIC: l.mxik,
        PackageCode: l.packageCode,
        GoodPrice: l.unitPrice,
        Price: price,
        Amount: l.qty,
        // Prices include VAT; this is the VAT part of the line.
        VAT: Math.round((price * l.vatPercent) / (100 + l.vatPercent)),
        VATPercent: l.vatPercent,
        ...(l.discount > 0 ? { Discount: l.discount } : {}),
        CommissionInfo: tin ? { TIN: tin } : {},
      };
    });
    const res = await fetch("https://api.click.uz/v2/merchant/payment/ofd_data/submit_items", {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json", Auth: merchantAuth() },
      body: JSON.stringify({
        service_id: Number(serviceId()),
        payment_id: Number(tx.click_paydoc_id),
        items,
        received_ecash: 0,
        received_cash: 0,
        received_card: items.reduce((n, i) => n + i.Price, 0),
      }),
      signal: AbortSignal.timeout(15_000),
    });
    const json = (await res.json().catch(() => null)) as { error_code?: number; error_note?: string } | null;
    if (json?.error_code === 0) await note("sent");
    else {
      const why = `failed: ${json?.error_note ?? `HTTP ${res.status}`}`;
      console.error(`[click] receipt for order ${order.number}:`, why);
      await note(why.slice(0, 300));
    }
  } catch (e) {
    console.error("[click] receipt failed:", e instanceof Error ? e.message : JSON.stringify(e));
    await note("failed: could not reach Click");
  }
}
