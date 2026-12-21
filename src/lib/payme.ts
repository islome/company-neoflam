import "server-only";
import { timingSafeEqual } from "node:crypto";
import { site } from "@/config/site";
import type { Locale } from "@/i18n/config";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { amountDue, expireAwaitingOrders, receiptLines, setOrderPayment, type PaymentChange } from "@/lib/payment-orders";

/**
 * Payme (Merchant API, https://developer.help.paycom.uz).
 *
 * 1. After an order with "Payme" is placed, the customer is sent to Payme's page (paymeCheckoutUrl).
 * 2. Payme then calls /api/payme (handlePaymeRequest) to check the order, create the payment, confirm it
 *    or cancel it. Each call is signed with the cashbox key, so only Payme can mark an order paid.
 *
 * Settings, in .env.local and Vercel (Payme stays off until PAYME_MERCHANT_ID and the key in use are set):
 *   PAYME_MERCHANT_ID  the cashbox (kassa) ID from the Payme Business cabinet
 *   PAYME_TEST_KEY     the cashbox's TEST_KEY, used while PAYME_TEST=1 (sandbox: test.paycom.uz, the checkout link also goes there)
 *   PAYME_KEY          the cashbox's live key, used once PAYME_TEST is removed
 *   PAYME_TEST         1 = sandbox (default while testing), empty = live payments
 */

/** The order number goes to Payme as this account field. Set the same name in the cashbox settings. */
export const PAYME_ACCOUNT_FIELD = "order_id";
/** Payme cancels a payment the customer didn't finish after 12 hours. */
const TIMEOUT_MS = 43_200_000;

const isTest = () => process.env.PAYME_TEST === "1" || process.env.PAYME_TEST === "true";
const activeKey = () => (isTest() ? process.env.PAYME_TEST_KEY : process.env.PAYME_KEY)?.trim() || "";
const merchantId = () => process.env.PAYME_MERCHANT_ID?.trim() || "";

/** Whether customers can pay with Payme on the site. */
export const paymeEnabled = () => Boolean(merchantId() && activeKey());


/** Payme's payment page for an order. Afterwards the customer comes back to /[lang]/payment/[number], which shows how it went. */
export function paymeCheckoutUrl(order: { number: number; total_uzs: number; delivery_uzs: number | null }, lang: Locale) {
  const params = [
    `m=${merchantId()}`,
    `ac.${PAYME_ACCOUNT_FIELD}=${order.number}`,
    `a=${amountDue(order) * 100}`,
    `l=${lang}`,
    `c=${site.url}/${lang}/payment/${order.number}`,
  ].join(";");
  // Sandbox checks go to test.paycom.uz (Payme's docs); checkout.test.paycom.uz doesn't know new cashboxes.
  const base = isTest() ? "https://test.paycom.uz" : "https://checkout.paycom.uz";
  return `${base}/${Buffer.from(params).toString("base64")}`;
}

// ---------------------------------------------------------------------------------------------------------
// Payme's calls to /api/payme

type Msg = { ru: string; uz: string; en: string };
class PaymeError extends Error {
  constructor(
    readonly code: number,
    readonly msg: Msg,
    readonly data?: string,
  ) {
    super(msg.en);
  }
}

const E = {
  auth: () => new PaymeError(-32504, { ru: "Недостаточно привилегий", uz: "Ruxsat yo‘q", en: "Insufficient privileges" }),
  notPost: () => new PaymeError(-32300, { ru: "Метод запроса не POST", uz: "So‘rov POST emas", en: "Request method is not POST" }),
  parse: () => new PaymeError(-32700, { ru: "Ошибка разбора JSON", uz: "JSON xato", en: "JSON parse error" }),
  invalid: () => new PaymeError(-32600, { ru: "Неверный запрос", uz: "Noto‘g‘ri so‘rov", en: "Invalid request" }),
  method: (name: string) =>
    new PaymeError(-32601, { ru: "Метод не найден", uz: "Metod topilmadi", en: "Method not found" }, name),
  system: () => new PaymeError(-32400, { ru: "Системная ошибка", uz: "Tizim xatosi", en: "System error" }),
  amount: () => new PaymeError(-31001, { ru: "Неверная сумма", uz: "Noto‘g‘ri summa", en: "Wrong amount" }),
  notFound: () => new PaymeError(-31003, { ru: "Транзакция не найдена", uz: "Tranzaksiya topilmadi", en: "Transaction not found" }),
  cantPerform: () =>
    new PaymeError(-31008, { ru: "Невозможно выполнить операцию", uz: "Amalni bajarib bo‘lmaydi", en: "Unable to perform the operation" }),
  noOrder: () =>
    new PaymeError(-31050, { ru: "Заказ не найден", uz: "Buyurtma topilmadi", en: "Order not found" }, PAYME_ACCOUNT_FIELD),
  paid: () =>
    new PaymeError(-31051, { ru: "Заказ уже оплачен", uz: "Buyurtma allaqachon to‘langan", en: "The order is already paid" }, PAYME_ACCOUNT_FIELD),
  cancelled: () =>
    new PaymeError(-31052, { ru: "Заказ отменён", uz: "Buyurtma bekor qilingan", en: "The order is cancelled" }, PAYME_ACCOUNT_FIELD),
};

type OrderForPay = {
  id: string;
  number: number;
  status: string;
  payment_status: string;
  total_uzs: number;
  delivery_uzs: number | null;
  promo_uzs: number;
  voucher_uzs: number;
};
type Tx = {
  id: string;
  payme_id: string;
  order_id: string;
  amount: number;
  state: number;
  reason: number | null;
  payme_time: number;
  create_time: number;
  perform_time: number;
  cancel_time: number;
};


function db() {
  const supabase = getSupabaseAdmin();
  if (!supabase) throw E.system();
  return supabase;
}

const ORDER_COLUMNS = "id, number, status, payment_status, total_uzs, delivery_uzs, promo_uzs, voucher_uzs";

async function orderFromAccount(account: unknown): Promise<OrderForPay> {
  const raw = account && typeof account === "object" ? (account as Record<string, unknown>)[PAYME_ACCOUNT_FIELD] : null;
  const number = Number(raw);
  if (!Number.isSafeInteger(number) || number <= 0) throw E.noOrder();
  const { data, error } = await db().from("neoflam_orders").select(ORDER_COLUMNS).eq("number", number).maybeSingle();
  if (error) throw E.system();
  if (!data) throw E.noOrder();
  return { ...(data as OrderForPay), number: Number(data.number) };
}

/** The order may be paid, and for exactly this amount. */
function checkPayable(order: OrderForPay, amount: unknown) {
  if (order.status === "cancelled") throw E.cancelled();
  if (order.payment_status !== "unpaid") throw E.paid();
  if (typeof amount !== "number" || amount !== amountDue(order) * 100) throw E.amount();
}

async function txById(paymeId: unknown): Promise<Tx> {
  if (typeof paymeId !== "string" || !paymeId) throw E.invalid();
  const { data, error } = await db().from("neoflam_payme_transactions").select("*").eq("payme_id", paymeId).maybeSingle();
  if (error) throw E.system();
  if (!data) throw E.notFound();
  return normalizeTx(data);
}

const normalizeTx = (r: Record<string, unknown>): Tx => ({
  id: String(r.id),
  payme_id: String(r.payme_id),
  order_id: String(r.order_id),
  amount: Number(r.amount),
  state: Number(r.state),
  reason: r.reason === null ? null : Number(r.reason),
  payme_time: Number(r.payme_time),
  create_time: Number(r.create_time),
  perform_time: Number(r.perform_time),
  cancel_time: Number(r.cancel_time),
});

async function saveTx(id: string, patch: Partial<Tx>) {
  const { error } = await db().from("neoflam_payme_transactions").update(patch).eq("id", id);
  if (error) throw E.system();
}

/** Payme gave up on a payment the customer didn't finish in time. */
async function expire(tx: Tx) {
  await saveTx(tx.id, { state: -1, reason: 4, cancel_time: Date.now() });
}

/** The fiscal receipt Payme prints, from the order's product lines. Left out while a product has no MXIK yet. */
async function receiptDetail(order: OrderForPay) {
  const lines = await receiptLines(order, "payme");
  if (!lines) return undefined;
  return {
    receipt_type: 0,
    ...(order.delivery_uzs ? { shipping: { title: "Yetkazib berish", price: order.delivery_uzs * 100 } } : {}),
    items: lines.map((l) => ({
      title: l.title.slice(0, 128),
      price: l.unitPrice,
      count: l.qty,
      code: l.mxik,
      package_code: l.packageCode,
      vat_percent: l.vatPercent,
      ...(l.discount > 0 ? { discount: l.discount } : {}),
    })),
  };
}

const txResult = (tx: Tx) => ({ transaction: tx.id, state: tx.state });

async function run(method: string, p: Record<string, unknown>, changes: PaymentChange[]): Promise<unknown> {
  const supabase = db();
  switch (method) {
    case "CheckPerformTransaction": {
      await expireAwaitingOrders();
      const order = await orderFromAccount(p.account);
      checkPayable(order, p.amount);
      const detail = await receiptDetail(order);
      return { allow: true, ...(detail ? { detail } : {}) };
    }

    case "CreateTransaction": {
      if (typeof p.id !== "string" || typeof p.time !== "number") throw E.invalid();
      const { data: existing, error } = await supabase
        .from("neoflam_payme_transactions")
        .select("*")
        .eq("payme_id", p.id)
        .maybeSingle();
      if (error) throw E.system();
      if (existing) {
        const tx = normalizeTx(existing);
        if (tx.state !== 1) throw E.cantPerform();
        if (Date.now() - tx.create_time > TIMEOUT_MS) {
          await expire(tx);
          throw E.cantPerform();
        }
        return { create_time: tx.create_time, ...txResult(tx) };
      }

      await expireAwaitingOrders();
      const order = await orderFromAccount(p.account);
      checkPayable(order, p.amount);
      if (Date.now() - p.time > TIMEOUT_MS) throw E.cantPerform();
      // Another payment for this order is already waiting (or went through).
      const { data: open, error: openError } = await supabase
        .from("neoflam_payme_transactions")
        .select("id")
        .eq("order_id", order.id)
        .in("state", [1, 2])
        .limit(1);
      if (openError) throw E.system();
      if (open && open.length > 0) throw E.cantPerform();

      const now = Date.now();
      const { data: created, error: insertError } = await supabase
        .from("neoflam_payme_transactions")
        .insert({ payme_id: p.id, order_id: order.id, amount: p.amount, payme_time: p.time, create_time: now })
        .select("*")
        .single();
      // A unique-index clash means another payment for the order got in at the same moment.
      if (insertError?.code === "23505") throw E.cantPerform();
      if (insertError || !created) throw E.system();
      const tx = normalizeTx(created);
      return { create_time: tx.create_time, ...txResult(tx) };
    }

    case "PerformTransaction": {
      const tx = await txById(p.id);
      if (tx.state === 2) return { perform_time: tx.perform_time, ...txResult(tx) };
      if (tx.state !== 1) throw E.cantPerform();
      if (Date.now() - tx.create_time > TIMEOUT_MS) {
        await expire(tx);
        throw E.cantPerform();
      }
      const { data: order, error } = await supabase.from("neoflam_orders").select(ORDER_COLUMNS).eq("id", tx.order_id).single();
      if (error || !order) throw E.system();
      if (order.status === "cancelled" || order.payment_status !== "unpaid") throw E.cantPerform();

      const performed = { state: 2, perform_time: Date.now() };
      await saveTx(tx.id, performed);
      await setOrderPayment(order, "paid");
      changes.push({ number: Number(order.number), from: order.payment_status, to: "paid" });
      return { perform_time: performed.perform_time, transaction: tx.id, state: 2 };
    }

    case "CancelTransaction": {
      const tx = await txById(p.id);
      if (tx.state < 0) return { cancel_time: tx.cancel_time, ...txResult(tx) };
      const reason = typeof p.reason === "number" ? p.reason : null;
      const cancel = { state: tx.state === 2 ? -2 : -1, reason, cancel_time: Date.now() };
      await saveTx(tx.id, cancel);
      if (tx.state === 2) {
        // A refund made in the Payme cabinet: the order shows as refunded.
        const { data: order, error } = await supabase.from("neoflam_orders").select("id, number, status, payment_status").eq("id", tx.order_id).single();
        if (error || !order) throw E.system();
        if (order.payment_status === "paid") {
          await setOrderPayment(order, "refunded");
          changes.push({ number: Number(order.number), from: order.payment_status, to: "refunded" });
        }
      }
      return { cancel_time: cancel.cancel_time, transaction: tx.id, state: cancel.state };
    }

    case "CheckTransaction": {
      const tx = await txById(p.id);
      return {
        create_time: tx.create_time,
        perform_time: tx.perform_time,
        cancel_time: tx.cancel_time,
        transaction: tx.id,
        state: tx.state,
        reason: tx.reason,
      };
    }

    case "GetStatement": {
      if (typeof p.from !== "number" || typeof p.to !== "number") throw E.invalid();
      const { data, error } = await supabase
        .from("neoflam_payme_transactions")
        .select("*, neoflam_orders (number)")
        .gte("payme_time", p.from)
        .lte("payme_time", p.to)
        .order("payme_time");
      if (error) throw E.system();
      return {
        transactions: (data ?? []).map((r) => {
          const tx = normalizeTx(r);
          const number = (r.neoflam_orders as { number: number } | null)?.number;
          return {
            id: tx.payme_id,
            time: tx.payme_time,
            amount: tx.amount,
            account: { [PAYME_ACCOUNT_FIELD]: String(number ?? "") },
            create_time: tx.create_time,
            perform_time: tx.perform_time,
            cancel_time: tx.cancel_time,
            transaction: tx.id,
            state: tx.state,
            reason: tx.reason,
          };
        }),
      };
    }

    default:
      throw E.method(method);
  }
}

/** Payme signs each call with HTTP Basic auth: login "Paycom", password = the cashbox key. */
function authorized(header: string | null) {
  const key = activeKey();
  if (!key || !merchantId() || !header?.startsWith("Basic ")) return false;
  const decoded = Buffer.from(header.slice(6).trim(), "base64").toString("utf8");
  const password = decoded.slice(decoded.indexOf(":") + 1);
  const a = Buffer.from(password);
  const b = Buffer.from(key);
  return decoded.includes(":") && a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Answers one call from Payme. Always HTTP 200 with a JSON-RPC body, as Payme requires.
 * Returns the order payment changes, so the caller can tell staff after the answer has gone out.
 */
export async function handlePaymeRequest(request: Request): Promise<{ body: unknown; changes: PaymentChange[] }> {
  const changes: PaymentChange[] = [];
  let id: unknown = null;
  try {
    if (request.method !== "POST") throw E.notPost();
    let rpc: unknown;
    try {
      rpc = await request.json();
    } catch {
      throw E.parse();
    }
    if (!rpc || typeof rpc !== "object") throw E.invalid();
    const { method, params } = rpc as { method?: unknown; params?: unknown; id?: unknown };
    id = (rpc as { id?: unknown }).id ?? null;
    // Checked before anything is read from the database.
    if (!authorized(request.headers.get("authorization"))) throw E.auth();
    if (typeof method !== "string" || !params || typeof params !== "object") throw E.invalid();
    const result = await run(method, params as Record<string, unknown>, changes);
    return { body: { id, result }, changes };
  } catch (e) {
    const err = e instanceof PaymeError ? e : E.system();
    if (!(e instanceof PaymeError)) console.error("[payme] failed:", e instanceof Error ? e.message : JSON.stringify(e));
    return {
      body: { id, error: { code: err.code, message: err.msg, ...(err.data ? { data: err.data } : {}) } },
      changes,
    };
  }
}
