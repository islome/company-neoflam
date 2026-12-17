import "server-only";
import { getDictionary } from "@/i18n/get-dictionary";
import { sizeLabel } from "@/lib/catalog/variant-label";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { site } from "@/config/site";
import { ORDER_SELECT, customerOrderCounts, toStudioOrder, type OrderRow } from "@/lib/studio/studio-orders";
import { intlPhone, uzs, type StudioOrder } from "@/lib/studio/order-types";
import type { ColorKey } from "@/data/catalog";

/**
 * New-order alerts in Telegram. Needs two env vars (in .env.local and in Vercel, never in code):
 *   TELEGRAM_BOT_TOKEN  the bot's token from @BotFather
 *   TELEGRAM_CHAT_ID    the staff group (or person) to write to; several are separated by commas
 * Without them alerts are simply off; orders are saved either way.
 */
const token = () => process.env.TELEGRAM_BOT_TOKEN?.trim() || null;
const chatIds = () =>
  (process.env.TELEGRAM_CHAT_ID ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

export type TelegramState = "on" | "no-token" | "no-chat";
export function telegramState(): TelegramState {
  if (!token()) return "no-token";
  return chatIds().length ? "on" : "no-chat";
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

async function call<T>(method: string, body?: Record<string, unknown>): Promise<T> {
  const key = token();
  if (!key) throw new Error("TELEGRAM_BOT_TOKEN is not set.");
  const res = await fetch(`https://api.telegram.org/bot${key}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body ?? {}),
    signal: AbortSignal.timeout(10_000),
    cache: "no-store",
  });
  const json = (await res.json().catch(() => null)) as { ok: boolean; result?: T; description?: string } | null;
  // Never log or return the URL: it holds the token.
  if (!json?.ok) throw new Error(json?.description ?? `Telegram answered ${res.status}`);
  return json.result as T;
}

/** Sends an HTML message to every staff chat. Returns how many chats got it and the first error. */
export async function sendToStaff(html: string) {
  const ids = chatIds();
  const results = await Promise.allSettled(
    ids.map((chat_id) => call("sendMessage", { chat_id, text: html, parse_mode: "HTML", link_preview_options: { is_disabled: true } })),
  );
  const failed = results.find((r): r is PromiseRejectedResult => r.status === "rejected");
  return {
    sent: results.filter((r) => r.status === "fulfilled").length,
    of: ids.length,
    error: failed ? String(failed.reason instanceof Error ? failed.reason.message : failed.reason) : null,
  };
}

/** Chats that recently wrote to the bot (or added it to a group), so staff can find the chat id to use. */
export async function recentChats(): Promise<{ id: string; title: string; type: string }[]> {
  type Chat = { id: number; type: string; title?: string; first_name?: string; last_name?: string; username?: string };
  type Update = { message?: { chat: Chat }; channel_post?: { chat: Chat }; my_chat_member?: { chat: Chat } };
  const updates = await call<Update[]>("getUpdates", { allowed_updates: ["message", "channel_post", "my_chat_member"] });
  const chats = new Map<string, { id: string; title: string; type: string }>();
  for (const u of updates) {
    const c = u.message?.chat ?? u.channel_post?.chat ?? u.my_chat_member?.chat;
    if (!c) continue;
    const title = c.title ?? ([c.first_name, c.last_name].filter(Boolean).join(" ") || (c.username ? `@${c.username}` : String(c.id)));
    chats.set(String(c.id), { id: String(c.id), title, type: c.type });
  }
  return [...chats.values()].reverse();
}

/** The alert text for one order, in Uzbek (the staff's language), using the site's own wording. */
export async function orderAlert(o: StudioOrder) {
  const t = await getDictionary("uz");
  const colors = t.catalog.colors as Record<string, string>;
  const lines: string[] = [];

  lines.push(`🛒 <b>Yangi buyurtma №${o.number}</b>`);
  lines.push("");
  lines.push(`👤 ${esc(`${o.customer.firstName} ${o.customer.lastName}`.trim())}${o.customer.orders > 1 ? ` · ${o.customer.orders}-buyurtmasi` : ""}`);
  // Plain text: Telegram makes phone numbers tappable itself, and rejects tel: links in messages.
  lines.push(`📞 ${intlPhone(o.customer.phone)}`);
  if (o.customer.email) lines.push(`✉️ ${esc(o.customer.email)}`);
  lines.push("");

  if (o.method === "ship") {
    const a = o.address;
    const place = [a.region, a.city, [a.street, a.house].filter(Boolean).join(" "), a.apartment ? `${a.apartment}-xonadon` : null]
      .filter(Boolean)
      .join(", ");
    lines.push(`🚚 <b>${t.checkout.methods.ship.label}:</b> ${esc(place)}`);
    if (a.note) lines.push(`💬 ${esc(a.note)}`);
  } else {
    lines.push(`🏬 <b>${t.checkout.methods.pickup.label}:</b> ${esc(o.pickup?.address ?? o.pickup?.store ?? "")}`);
  }
  lines.push("");

  for (const i of o.items) {
    const detail = [
      i.variant ? `${t.detail.variantTypes[i.variant.type]} ${sizeLabel(i.variant, t.detail)}` : null,
      i.color ? (colors[i.color as ColorKey] ?? i.color) : null,
    ]
      .filter(Boolean)
      .join(", ");
    const name = `${esc(i.name)}${detail ? ` (${esc(detail)})` : ""}`;
    lines.push(
      i.gift
        ? `🎁 <b>${t.account.gift}:</b> ${name} × ${i.qty}`
        : `• ${name} × ${i.qty} — ${uzs(i.total)}${i.listPrice ? ` <s>${uzs(i.listPrice * i.qty)}</s>` : ""}`,
    );
  }
  lines.push("");

  lines.push(`Mahsulotlar: ${uzs(o.subtotal)}`);
  if (o.offerSavings > 0) lines.push(`Aksiya chegirmasi: −${uzs(o.offerSavings)} (narxga kiritilgan)`);
  if (o.promo) lines.push(`🏷 Promo-kod <code>${esc(o.promo.code)}</code>${o.promo.percent ? ` (−${o.promo.percent}%)` : ""}: −${uzs(o.promo.off)}`);
  if (o.voucher) lines.push(`🎟 Sovg‘a sertifikati <code>${esc(o.voucher.code)}</code>: −${uzs(o.voucher.off)}`);
  lines.push(
    `<b>Jami: ${uzs(o.total)}</b>${o.method === "ship" ? ` + ${t.account.deliveryLater}` : ""}`,
  );
  const pay = o.payment.method === "cash" && o.method === "pickup" ? t.checkout.payMethods.cashPickup : t.checkout.payMethods[o.payment.method];
  lines.push(`💳 ${pay} · ${o.payment.status === "paid" ? t.account.paid : t.account.unpaid}`);
  lines.push(`🌐 Sayt tili: ${o.locale.toUpperCase()}`);

  // Telegram only links real web addresses, so the Studio link is left out on a local dev server.
  if (site.url.startsWith("https://")) {
    lines.push("");
    lines.push(`<a href="${site.url}/uz/studio/orders?order=${o.number}">Studio’da ochish →</a>`);
  }
  return lines.join("\n");
}

/** Sends the alert for a just-placed order. Never throws: the order is saved whatever happens here. */
export async function notifyNewOrder(number: number) {
  if (telegramState() !== "on") return;
  const supabase = getSupabaseAdmin();
  if (!supabase) return;
  try {
    const { data, error } = await supabase.from("neoflam_orders").select(ORDER_SELECT).eq("number", number).single();
    if (error || !data) throw error ?? new Error("order not found");
    const row = data as unknown as OrderRow;
    const counts = await customerOrderCounts([row.customer_id]);
    // The alert shows no photos, so no image lookup is needed.
    const order = toStudioOrder(row, { products: new Map(), gifts: new Map() }, counts.get(row.customer_id) ?? 1);
    const result = await sendToStaff(await orderAlert(order));
    if (result.error) console.error(`[telegram] order ${number}: sent to ${result.sent} of ${result.of} chats:`, result.error);
  } catch (e) {
    console.error(`[telegram] order ${number} alert failed:`, e instanceof Error ? e.message : JSON.stringify(e));
  }
}
