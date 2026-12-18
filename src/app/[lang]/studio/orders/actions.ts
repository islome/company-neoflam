"use server";

import { after } from "next/server";
import { requireStudio } from "@/lib/studio/studio-auth";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { ORDER_SELECT, customerOrderCounts, getStudioOrders, loadImages, ordersFingerprint, toStudioOrder, type OrderRow } from "@/lib/studio/studio-orders";
import { expireAwaitingOrders } from "@/lib/payment-orders";
import { orderStatuses, paymentStatuses, uzs, type OrderEvent, type OrderStatus, type PaymentStatus, type StudioOrder } from "@/lib/studio/order-types";
import { notifyOrderChange, recentChats, sendToStaff, telegramState } from "@/lib/telegram";

type Result<T> = { ok: true; data: T } | { ok: false; error: string };

const fail = (e: unknown): { ok: false; error: string } => ({
  ok: false,
  error: e instanceof Error ? e.message : "Something went wrong.",
});

export type OrderChange =
  | { status: OrderStatus }
  | { payment: PaymentStatus }
  /** The courier fee in so'm, or null to clear it. */
  | { delivery: number | null }
  | { note: string };

const MAX_DELIVERY = 10_000_000;

async function loadRow(number: number): Promise<OrderRow> {
  const supabase = getSupabaseAdmin();
  if (!supabase) throw new Error("Supabase is not configured.");
  const { data, error } = await supabase.from("neoflam_orders").select(ORDER_SELECT).eq("number", number).maybeSingle();
  if (error) throw new Error(`Could not load the order: ${error.message}`);
  if (!data) throw new Error(`Order №${number} was not found.`);
  return data as unknown as OrderRow;
}

/** Changes one thing on an order, records it in the order's history and returns the order as it is now. */
export async function updateOrder(number: number, change: OrderChange): Promise<Result<StudioOrder>> {
  try {
    await requireStudio();
    const supabase = getSupabaseAdmin();
    if (!supabase) throw new Error("Supabase is not configured.");
    if (!Number.isSafeInteger(number) || number <= 0) throw new Error("Invalid order.");
    const row = await loadRow(number);

    let patch: Record<string, unknown>;
    let event: { kind: OrderEvent["kind"]; from: string | null; to: string | null };
    if ("status" in change) {
      if (!orderStatuses.includes(change.status)) throw new Error("Unknown status.");
      if (change.status === "awaiting_payment") throw new Error("Only the checkout puts an order in “Awaiting payment”.");
      if (change.status === "ready_for_pickup" && row.method !== "pickup") throw new Error("Only pickup orders can be ready for pickup.");
      if (change.status === "shipped" && row.method !== "ship") throw new Error("Pickup orders aren't shipped.");
      patch = { status: change.status };
      event = { kind: "status", from: row.status, to: change.status };
    } else if ("payment" in change) {
      if (!paymentStatuses.includes(change.payment)) throw new Error("Unknown payment status.");
      if (change.payment === "refunded" && row.payment_status !== "paid") throw new Error("Only a paid order can be refunded.");
      patch = { payment_status: change.payment };
      event = { kind: "payment", from: row.payment_status, to: change.payment };
    } else if ("delivery" in change) {
      if (row.method !== "ship") throw new Error("Pickup orders have no delivery fee.");
      const fee = change.delivery;
      if (fee !== null && !(Number.isSafeInteger(fee) && fee >= 0 && fee <= MAX_DELIVERY)) {
        throw new Error(`The delivery fee must be a whole number of so‘m, up to ${uzs(MAX_DELIVERY)}.`);
      }
      patch = { delivery_uzs: fee };
      event = {
        kind: "delivery",
        from: row.delivery_uzs === null ? null : String(row.delivery_uzs),
        to: fee === null ? null : String(fee),
      };
    } else if ("note" in change) {
      const note = String(change.note ?? "").trim().slice(0, 2000);
      patch = { staff_note: note || null };
      event = { kind: "note", from: null, to: note || null };
    } else {
      throw new Error("Nothing to change.");
    }

    const unchanged = event.kind === "note" ? (row.staff_note ?? null) === event.to : event.from === event.to;
    if (!unchanged) {
      const { error } = await supabase.from("neoflam_orders").update(patch).eq("id", row.id);
      if (error) throw new Error(`Could not save: ${error.message}`);
      const { error: logError } = await supabase
        .from("neoflam_order_events")
        .insert({ order_id: row.id, kind: event.kind, from_value: event.from, to_value: event.to });
      // The change itself is saved; a missing history line shouldn't undo it.
      if (logError) console.error("[studio] order history not saved:", logError.message);
    }

    const [fresh, images, counts] = await Promise.all([loadRow(number), loadImages(), customerOrderCounts([row.customer_id])]);
    const order = toStudioOrder(fresh, images, counts.get(row.customer_id) ?? 1);
    // Tell the staff group in Telegram, after the Studio has its answer (a slow Telegram never holds it up).
    if (!unchanged) after(() => notifyOrderChange(order, event));
    return { ok: true, data: order };
  } catch (e) {
    return fail(e);
  }
}

/** Sends a test message to the staff chats, so staff can check the alerts reach them. */
export async function sendTelegramTest(): Promise<Result<{ sent: number; of: number }>> {
  try {
    await requireStudio();
    const state = telegramState();
    if (state === "no-token") throw new Error("Add TELEGRAM_BOT_TOKEN first.");
    if (state === "no-chat") throw new Error("Add TELEGRAM_CHAT_ID first.");
    const r = await sendToStaff("✅ <b>Neoflam Studio</b>\nYangi buyurtmalar haqidagi xabarlar shu yerga keladi.");
    if (r.sent === 0) throw new Error(`Telegram refused the message: ${r.error ?? "unknown error"}`);
    return { ok: true, data: { sent: r.sent, of: r.of } };
  } catch (e) {
    return fail(e);
  }
}

/** Chats that recently messaged the bot, to find the TELEGRAM_CHAT_ID to use. */
export async function findTelegramChats(): Promise<Result<{ id: string; title: string; type: string }[]>> {
  try {
    await requireStudio();
    if (telegramState() === "no-token") throw new Error("Add TELEGRAM_BOT_TOKEN first.");
    return { ok: true, data: await recentChats() };
  } catch (e) {
    return fail(e);
  }
}

/** Whether any order changed: the Orders page asks every few seconds and reloads its list only when this differs. */
export async function ordersVersion(): Promise<Result<string>> {
  try {
    await requireStudio();
    await expireAwaitingOrders();
    return { ok: true, data: await ordersFingerprint() };
  } catch (e) {
    return fail(e);
  }
}

/** Every order again, as the Orders and Archive pages show them, with the server's current time. */
export async function reloadOrders(): Promise<Result<{ orders: StudioOrder[]; version: string; now: string }>> {
  try {
    await requireStudio();
    // getStudioOrders cancels expired unpaid orders first, so the fingerprint is taken after it.
    const orders = await getStudioOrders();
    return { ok: true, data: { orders, version: await ordersFingerprint(), now: new Date().toISOString() } };
  } catch (e) {
    return fail(e);
  }
}
