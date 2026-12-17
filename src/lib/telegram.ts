import "server-only";
import { getDictionary } from "@/i18n/get-dictionary";
import { sizeLabel } from "@/lib/catalog/variant-label";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { site } from "@/config/site";
import { getStores } from "@/lib/stores";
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

/** Telegram refuses messages over 4096 characters; leave room for the closing lines. */
const MAX_LENGTH = 3900;

const MONTHS = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentyabr", "oktyabr", "noyabr", "dekabr"];
const LANGUAGES = { uz: "o‘zbek tili", ru: "rus tili", en: "ingliz tili" } as const;

/** "17-dekabr 2026, 16:13" in Tashkent time (UTC+5, no daylight saving). */
function tashkentTime(iso: string) {
  const d = new Date(new Date(iso).getTime() + 5 * 60 * 60 * 1000);
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mm = String(d.getUTCMinutes()).padStart(2, "0");
  return `${d.getUTCDate()}-${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}, ${hh}:${mm}`;
}

/** A labelled line, left out when there is no value. Values are escaped here. */
const field = (label: string, value: string | null | undefined) => (value ? `${label}: ${esc(value)}` : null);

/**
 * The alert text for one order. Rule from the owner: every detail of the order, and all of it in Uzbek
 * (the site's own Uzbek wording is reused wherever it exists). Only what the customer typed (address,
 * note) and product names stay as they are.
 */
export async function orderAlert(o: StudioOrder, kind: "new" | "paid" = "new") {
  const [t, stores] = await Promise.all([getDictionary("uz"), getStores().catch(() => [])]);
  const colors = t.catalog.colors as Record<string, string>;
  const out: (string | null)[] = [];
  const blank = () => out.push("");

  if (kind === "paid") {
    out.push(`✅ <b>Buyurtma №${o.number} to‘landi</b>`);
    out.push(`💰 To‘langan summa: <b>${uzs(o.total + (o.delivery ?? 0))}</b>`);
    out.push(`🕒 To‘langan vaqt: ${tashkentTime(new Date().toISOString())} (Toshkent vaqti)`);
    out.push(`📅 Buyurtma berilgan: ${tashkentTime(o.createdAt)}`);
    out.push(`📍 Buyurtma holati: ${t.account.status[o.status]}`);
  } else {
    out.push(`🛒 <b>Yangi buyurtma №${o.number}</b>`);
    out.push(`🕒 ${tashkentTime(o.createdAt)} (Toshkent vaqti)`);
  }
  blank();

  out.push("👤 <b>Mijoz</b>");
  out.push(field("Ism", `${o.customer.firstName} ${o.customer.lastName}`.trim()));
  // Plain text: Telegram makes phone numbers tappable itself, and rejects tel: links in messages.
  out.push(`Telefon: ${intlPhone(o.customer.phone)}`);
  out.push(field("Email", o.customer.email));
  out.push(`Sayt tili: ${LANGUAGES[o.locale]}`);
  out.push(o.customer.orders > 1 ? `Doimiy mijoz: bu uning ${o.customer.orders}-buyurtmasi` : "Yangi mijoz: birinchi buyurtmasi");
  blank();

  if (o.method === "ship") {
    const a = o.address;
    out.push("🚚 <b>Yetkazib berish (kuryer orqali)</b>");
    out.push(field("Viloyat", a.region));
    out.push(field("Shahar / tuman", a.city));
    out.push(field("Ko‘cha", a.street));
    out.push(field("Uy", a.house));
    out.push(field("Xonadon", a.apartment));
    out.push(field("Kuryer uchun izoh", a.note));
  } else {
    const store = stores.find((s) => s.id === o.pickup?.store);
    out.push("🏬 <b>Do‘kondan olib ketish</b>");
    // Without the store list, the address saved with the order (as the customer saw it) is enough.
    out.push(field("Do‘kon", store ? `${store.name}, ${store.city.uz}` : null));
    out.push(field("Manzil", store?.address ?? o.pickup?.address ?? null));
    out.push(field("Ish vaqti", store?.hours));
  }
  blank();

  const bought = o.items.filter((i) => !i.gift);
  const gifts = o.items.filter((i) => i.gift);
  const pieces = bought.reduce((n, i) => n + i.qty, 0);
  out.push(`📦 <b>Mahsulotlar (${pieces} dona)</b>`);
  const itemLines = bought.map((i, k) => {
    const lines = [`${k + 1}. <b>${esc(i.name)}</b>`];
    const detail = [
      i.color ? `Rang: ${colors[i.color as ColorKey] ?? i.color}` : null,
      i.variant ? `O‘lcham: ${t.detail.variantTypes[i.variant.type]} ${sizeLabel(i.variant, t.detail)}` : null,
      i.variant?.code ? `Kod: ${i.variant.code}` : null,
    ].filter(Boolean);
    if (detail.length) lines.push(`    ${esc(detail.join(" · "))}`);
    lines.push(`    ${i.qty} × ${uzs(i.unitPrice)} = <b>${uzs(i.total)}</b>`);
    if (i.listPrice) lines.push(`    Aksiyagacha narxi: <s>${uzs(i.listPrice)}</s>`);
    return lines.join("\n");
  });
  out.push(...itemLines);
  for (const g of gifts) out.push(`🎁 <b>Sovg‘a (bepul):</b> ${esc(g.name)} × ${g.qty} — buyurtmaga qo‘shib qadoqlang`);
  blank();

  out.push("💰 <b>Hisob</b>");
  out.push(`Mahsulotlar: ${uzs(o.subtotal)}`);
  if (o.offerSavings > 0) out.push(`Aksiya chegirmasi (narxlarga kiritilgan): −${uzs(o.offerSavings)}`);
  if (o.promo) out.push(`Promo-kod <code>${esc(o.promo.code)}</code>${o.promo.percent ? ` (−${o.promo.percent}%)` : ""}: −${uzs(o.promo.off)}`);
  if (o.voucher) out.push(`Sovg‘a sertifikati <code>${esc(o.voucher.code)}</code>: −${uzs(o.voucher.off)}`);
  if (o.method === "ship") {
    out.push(o.delivery === null ? "Yetkazib berish: narxi alohida belgilanadi" : `Yetkazib berish: ${o.delivery === 0 ? "bepul" : uzs(o.delivery)}`);
  } else {
    out.push("Olib ketish: bepul");
  }
  const toPay = o.total + (o.delivery ?? 0);
  out.push(`<b>Jami to‘lov: ${uzs(toPay)}</b>${o.method === "ship" && o.delivery === null ? " + yetkazib berish" : ""}`);
  blank();

  const pay = o.payment.method === "cash" && o.method === "pickup" ? t.checkout.payMethods.cashPickup : t.checkout.payMethods[o.payment.method];
  const payState = { unpaid: t.account.unpaid, paid: t.account.paid, refunded: "Qaytarilgan" }[o.payment.status];
  out.push("💳 <b>To‘lov</b>");
  out.push(`Usul: ${pay}`);
  out.push(`Holat: ${payState}`);
  if (o.payment.method !== "cash" && o.payment.status === "unpaid") {
    out.push("Onlayn to‘lov hali ulanmagan: mijozga qo‘ng‘iroq qilib, to‘lovni kelishib oling.");
  }

  // Telegram only links real web addresses, so the Studio link is left out on a local dev server.
  const tail = site.url.startsWith("https://")
    ? ["", `<a href="${site.url}/uz/studio/orders?order=${o.number}">Buyurtmani Studio’da ochish →</a>`]
    : [];

  let text = [...out.filter((l): l is string => l !== null), ...tail].join("\n");
  // A very long order would go over Telegram's limit: list as many items as fit and point to the Studio.
  if (text.length > MAX_LENGTH) {
    const head = out.slice(0, out.indexOf(`📦 <b>Mahsulotlar (${pieces} dona)</b>`) + 1).filter((l): l is string => l !== null);
    const rest = out.slice(out.indexOf(itemLines[itemLines.length - 1]) + 1).filter((l): l is string => l !== null);
    const fixed = [...head, ...rest, ...tail].join("\n").length + 80;
    const shown: string[] = [];
    let used = fixed;
    for (const line of itemLines) {
      if (used + line.length + 1 > MAX_LENGTH) break;
      shown.push(line);
      used += line.length + 1;
    }
    const more = `… yana ${itemLines.length - shown.length} ta mahsulot: to‘liq ro‘yxat Studio’da`;
    text = [...head, ...shown, more, ...rest, ...tail].join("\n");
  }
  return text;
}

const PAYMENT_UZ = { unpaid: "To‘lanmagan", paid: "To‘langan", refunded: "Qaytarilgan" } as const;

/** What staff changed in the Studio, as `updateOrder` records it. */
export type OrderChangeEvent = { kind: "status" | "payment" | "delivery" | "note"; from: string | null; to: string | null };

/**
 * A short update for the staff group after an order changes in the Studio (status, refund, delivery fee).
 * A payment marked paid gets the full order instead (see `notifyOrderChange`).
 */
export async function orderUpdate(o: StudioOrder, e: OrderChangeEvent) {
  const t = await getDictionary("uz");
  const status = (v: string | null) => (v && v in t.account.status ? t.account.status[v as keyof typeof t.account.status] : "—");
  const pay = (v: string | null) => (v && v in PAYMENT_UZ ? PAYMENT_UZ[v as keyof typeof PAYMENT_UZ] : "—");
  const fee = (v: string | null) => (v === null ? "belgilanmagan" : v === "0" ? "bepul" : uzs(Number(v)));
  const icon = { status: o.status === "cancelled" ? "❌" : o.status === "completed" ? "🏁" : "🔄", payment: "💳", delivery: "🚚", note: "📝" }[e.kind];
  const change = {
    status: `Holat: ${status(e.from)} → <b>${status(e.to)}</b>`,
    payment: `To‘lov: ${pay(e.from)} → <b>${pay(e.to)}</b>`,
    delivery: `Yetkazib berish narxi: ${fee(e.from)} → <b>${fee(e.to)}</b>`,
    note: "",
  }[e.kind];
  const lines = [
    `${icon} <b>Buyurtma №${o.number}</b> · ${esc(`${o.customer.firstName} ${o.customer.lastName}`.trim())}`,
    change,
    `Telefon: ${intlPhone(o.customer.phone)}`,
    `Jami to‘lov: ${uzs(o.total + (o.delivery ?? 0))}${o.method === "ship" && o.delivery === null ? " + yetkazib berish" : ""} · ${PAYMENT_UZ[o.payment.status]}`,
    `🕒 ${tashkentTime(new Date().toISOString())}`,
  ];
  if (site.url.startsWith("https://")) lines.push(`<a href="${site.url}/uz/studio/orders?order=${o.number}">Studio’da ochish →</a>`);
  return lines.join("\n");
}

/**
 * Tells the staff group about a change made in the Studio. Marked paid: the full order, as the owner asked.
 * Status, refund and delivery fee changes: a short update. Staff notes stay in the Studio. Never throws.
 */
export async function notifyOrderChange(o: StudioOrder, e: OrderChangeEvent) {
  if (telegramState() !== "on" || e.kind === "note") return;
  try {
    const text = e.kind === "payment" && e.to === "paid" ? await orderAlert(o, "paid") : await orderUpdate(o, e);
    const result = await sendToStaff(text);
    if (result.error) console.error(`[telegram] order ${o.number} update: sent to ${result.sent} of ${result.of} chats:`, result.error);
  } catch (err) {
    console.error(`[telegram] order ${o.number} update failed:`, err instanceof Error ? err.message : JSON.stringify(err));
  }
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
