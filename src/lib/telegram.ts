import "server-only";
import { getDictionary } from "@/i18n/get-dictionary";
import { sizeLabel } from "@/lib/catalog/variant-label";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { site } from "@/config/site";
import { getStores } from "@/lib/stores";
import { storeTitle } from "@/data/partners";
import { isOnline } from "@/lib/online-payments";
import { ORDER_SELECT, customerOrderCounts, toStudioOrder, type OrderRow } from "@/lib/studio/studio-orders";
import { uzs, type StudioOrder } from "@/lib/studio/order-types";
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

/** "17-dekabr 2026, 16:13" in Tashkent time (UTC+5, no daylight saving). */
function tashkentTime(iso: string) {
  const d = new Date(new Date(iso).getTime() + 5 * 60 * 60 * 1000);
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mm = String(d.getUTCMinutes()).padStart(2, "0");
  return `${d.getUTCDate()}-${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}, ${hh}:${mm}`;
}

/** Paid orders live in the Studio's Archive, the rest in Orders (the Studio redirects a stale link too). */
const studioPage = (o: StudioOrder) => (o.payment.status === "paid" ? "archive" : "orders");

/** Width of a row inside a code block: fits a phone screen without wrapping. */
const ROW = 32;

/** "Mahsulotlar        1 699 000 so‘m": label left, value right, in a code block (not escaped). */
function row(label: string, value: string) {
  const gap = ROW - label.length - value.length;
  return gap >= 1 ? label + " ".repeat(gap) + value : `${label} ${value}`;
}

/** "Viloyat   Toshkent shahri": label in a fixed column, left out when there is no value (not escaped). */
const pair = (label: string, value: string | null | undefined, width = 10) => (value ? `${label.padEnd(width)}${value}` : null);

/** A code block (shown in Telegram as a framed, monospaced box). Lines are escaped here. */
const block = (lines: (string | null)[]) => `<pre>${esc(lines.filter((l): l is string => l !== null).join("\n"))}</pre>`;

/**
 * Phone in the form Telegram recognises as a phone number (no spaces), so staff can tap it to call.
 * Telegram doesn't allow tel: links in messages, and "+998 77 666 55 44" with spaces isn't recognised.
 */
const callable = (digits: string) => `+998${digits.slice(0, 9)}`;

/**
 * The alert text for one order. Owner's rules: every detail of the order, all of it in Uzbek (the site's
 * own Uzbek wording is reused where it exists), details in code blocks, a phone number staff can tap to
 * call, and no email, site language or delivery-fee line. Only what the customer typed (address, note)
 * and product names stay as written.
 */
export async function orderAlert(o: StudioOrder, kind: "new" | "paid" = "new") {
  const [t, stores] = await Promise.all([getDictionary("uz"), getStores().catch(() => [])]);
  const colors = t.catalog.colors as Record<string, string>;
  const toPay = o.total + (o.delivery ?? 0);

  const head: string[] = [];
  if (kind === "paid") {
    head.push(`✅ <b>Buyurtma №${o.number} to‘landi</b>`);
    head.push(
      block([
        row("Summa", uzs(toPay)),
        row("To‘landi", tashkentTime(new Date().toISOString())),
        row("Berildi", tashkentTime(o.createdAt)),
        row("Holat", t.account.status[o.status]),
      ]),
    );
  } else {
    head.push(`🛒 <b>Yangi buyurtma №${o.number}</b>`);
    head.push(`🕒 ${tashkentTime(o.createdAt)} (Toshkent vaqti)`);
  }

  const customer = [
    `👤 <b>${esc(`${o.customer.firstName} ${o.customer.lastName}`.trim())}</b>`,
    `📞 ${callable(o.customer.phone)}`,
    o.customer.orders > 1 ? `Doimiy mijoz · ${o.customer.orders}-buyurtmasi` : "Yangi mijoz · birinchi buyurtmasi",
  ].join("\n");

  let place: string;
  if (o.method === "ship") {
    const a = o.address;
    place = [
      "📍 <b>Manzil · kuryer orqali</b>",
      block([
        pair("Viloyat", a.region),
        pair("Tuman", a.city),
        pair("Ko‘cha", a.street),
        pair("Uy", a.house),
        pair("Xonadon", a.apartment),
        pair("Izoh", a.note),
      ]),
    ].join("\n");
  } else {
    const store = stores.find((s) => s.id === o.pickup?.store);
    place = [
      "🏬 <b>Do‘kondan olib ketish</b>",
      block([
        // Without the store list, the address saved with the order (as the customer saw it) is enough.
        pair("Do‘kon", store ? `${storeTitle(store, "uz")}, ${store.city.uz}` : null),
        pair("Manzil", store?.address.uz ?? o.pickup?.address ?? null),
        pair("Ish vaqti", store?.hours || null),
      ]),
    ].join("\n");
  }

  const bought = o.items.filter((i) => !i.gift);
  const gifts = o.items.filter((i) => i.gift);
  const pieces = bought.reduce((n, i) => n + i.qty, 0);
  const itemLines = bought.map((i, k) => {
    const detail = [
      i.color ? `Rang: ${colors[i.color as ColorKey] ?? i.color}` : null,
      i.variant ? `${t.detail.variantTypes[i.variant.type]} ${sizeLabel(i.variant, t.detail)}` : null,
      i.variant?.code ? `Kod: ${i.variant.code}` : null,
    ].filter(Boolean);
    return [
      `${k + 1}. ${i.name}`,
      detail.length ? `   ${detail.join(" · ")}` : null,
      `   ${i.qty} × ${uzs(i.unitPrice)} = ${uzs(i.total)}`,
      i.listPrice ? `   Aksiyagacha: ${uzs(i.listPrice)}` : null,
    ]
      .filter((l): l is string => l !== null)
      .join("\n");
  });
  const giftLines = gifts.map((g) => `🎁 Sovg‘a (bepul): ${g.name} × ${g.qty}\n   Buyurtmaga qo‘shib qadoqlang`);
  const items = (shown: string[], more: number) =>
    [
      `📦 <b>Mahsulotlar · ${pieces} dona</b>`,
      block([
        shown.join("\n\n"),
        more > 0 ? `\n… yana ${more} ta mahsulot: to‘liq ro‘yxat Studio’da` : null,
        giftLines.length ? `\n${giftLines.join("\n")}` : null,
      ]),
    ].join("\n");

  const money = [
    "💰 <b>Hisob</b>",
    block([
      row("Mahsulotlar", uzs(o.subtotal)),
      o.offerSavings > 0 ? row("Aksiya chegirmasi", `−${uzs(o.offerSavings)}`) : null,
      // Codes can be long, so each goes on its own line under its row to keep the amounts lined up.
      o.promo ? row(`Promo-kod${o.promo.percent ? ` −${o.promo.percent}%` : ""}`, `−${uzs(o.promo.off)}`) : null,
      o.promo ? `└ ${o.promo.code}` : null,
      o.voucher ? row("Sertifikat", `−${uzs(o.voucher.off)}`) : null,
      o.voucher ? `└ ${o.voucher.code}` : null,
      // The delivery fee isn't listed (owner's choice); once staff set one, the total includes it.
      "─".repeat(ROW),
      row("Jami to‘lov", uzs(toPay)),
    ]),
  ].join("\n");

  const pay = o.payment.method === "cash" && o.method === "pickup" ? t.checkout.payMethods.cashPickup : t.checkout.payMethods[o.payment.method];
  const payState = { unpaid: t.account.unpaid, paid: t.account.paid, refunded: "Qaytarilgan" }[o.payment.status];
  const payment = [
    `💳 <b>To‘lov:</b> ${pay} · <b>${payState}</b>`,
    o.payment.method !== "cash" && o.payment.status === "unpaid"
      ? isOnline(o.payment.method)
        ? `Mijoz ${o.payment.method === "click" ? "Click" : "Payme"} sahifasiga yo‘naltirildi. To‘lov o‘tishi bilan bu yerga xabar keladi.`
        : "Onlayn to‘lov hali ulanmagan: mijozga qo‘ng‘iroq qilib, to‘lovni kelishib oling."
      : null,
  ]
    .filter(Boolean)
    .join("\n");

  // Telegram only links real web addresses, so the Studio link is left out on a local dev server.
  const link = site.url.startsWith("https://") ? `🔗 <a href="${site.url}/uz/studio/${studioPage(o)}?order=${o.number}">Buyurtmani Studio’da ochish</a>` : null;

  const compose = (itemsPart: string) =>
    [head.join("\n"), customer, place, itemsPart, money, payment, link].filter(Boolean).join("\n\n");

  let text = compose(items(itemLines, 0));
  // A very long order would go over Telegram's limit: list as many items as fit and point to the Studio.
  if (text.length > MAX_LENGTH) {
    let fit = itemLines.length;
    while (fit > 1 && compose(items(itemLines.slice(0, fit), itemLines.length - fit)).length > MAX_LENGTH) fit--;
    text = compose(items(itemLines.slice(0, fit), itemLines.length - fit));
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
    `📞 ${callable(o.customer.phone)}`,
    block([row("Jami to‘lov", uzs(o.total + (o.delivery ?? 0))), row("To‘lov", PAYMENT_UZ[o.payment.status]), row("Vaqt", tashkentTime(new Date().toISOString()))]),
  ];
  if (site.url.startsWith("https://")) lines.push(`🔗 <a href="${site.url}/uz/studio/${studioPage(o)}?order=${o.number}">Studio’da ochish</a>`);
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

/** Loads an order the way alerts show it. */
async function alertOrder(number: number) {
  const supabase = getSupabaseAdmin();
  if (!supabase) throw new Error("Supabase is not configured");
  const { data, error } = await supabase.from("neoflam_orders").select(ORDER_SELECT).eq("number", number).single();
  if (error || !data) throw error ?? new Error("order not found");
  const row = data as unknown as OrderRow;
  const counts = await customerOrderCounts([row.customer_id]);
  // The alert shows no photos, so no image lookup is needed.
  return toStudioOrder(row, { products: new Map(), gifts: new Map() }, counts.get(row.customer_id) ?? 1);
}

/** Payme confirmed a payment (full paid message) or a refund was made in the Payme cabinet (short update). */
export async function notifyPaymentChange(number: number, from: string, to: "paid" | "refunded") {
  if (telegramState() !== "on") return;
  try {
    await notifyOrderChange(await alertOrder(number), { kind: "payment", from, to });
  } catch (e) {
    console.error(`[telegram] order ${number} payment alert failed:`, e instanceof Error ? e.message : JSON.stringify(e));
  }
}

/** Sends the alert for a just-placed order. Never throws: the order is saved whatever happens here. */
export async function notifyNewOrder(number: number) {
  if (telegramState() !== "on") return;
  try {
    const order = await alertOrder(number);
    const result = await sendToStaff(await orderAlert(order));
    if (result.error) console.error(`[telegram] order ${number}: sent to ${result.sent} of ${result.of} chats:`, result.error);
  } catch (e) {
    console.error(`[telegram] order ${number} alert failed:`, e instanceof Error ? e.message : JSON.stringify(e));
  }
}
