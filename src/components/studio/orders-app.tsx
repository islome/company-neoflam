"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import {
  ArrowClockwise,
  ArrowCounterClockwise,
  Check,
  CheckCircle,
  Clock,
  Copy,
  CreditCard,
  EnvelopeSimple,
  Gift,
  ImageBroken,
  MagnifyingGlass,
  Money,
  NotePencil,
  Package,
  Phone,
  SignOut,
  Storefront,
  Tag,
  TelegramLogo,
  Ticket,
  Truck,
  X,
  XCircle,
} from "@phosphor-icons/react";
import { colorSwatch, type ColorKey } from "@/data/catalog";
import type { VariantType } from "@/data/variants";
import { sizeLabel } from "@/lib/catalog/variant-label";
import type { PayMethod } from "@/lib/checkout-draft";
import { intlPhone, orderStatuses, uzs, type OrderEvent, type OrderStatus, type PaymentStatus, type StudioOrder } from "@/lib/studio/order-types";
import type { TelegramState } from "@/lib/telegram";
import { logout } from "@/app/[lang]/studio/actions";
import { findTelegramChats, ordersVersion, reloadOrders, sendTelegramTest, updateOrder, type OrderChange } from "@/app/[lang]/studio/orders/actions";
import { StudioNav } from "./studio-nav";

/** "orders": orders still waiting for payment. "archive": paid orders (still fully editable). */
export type OrdersView = "orders" | "archive";

/** Paid orders live in the Archive; everything else (unpaid, refunded) stays in Orders. */
const viewOf = (o: StudioOrder): OrdersView => (o.payment.status === "paid" ? "archive" : "orders");

type Props = {
  view: OrdersView;
  orders: StudioOrder[];
  /** The server's clock, for "this month" (so server and browser agree). */
  /** Fingerprint of the orders as loaded, to tell when something changed on the server. */
  version: string;
  now: string;
  canSave: boolean;
  telegram: TelegramState;
  colorNames: Record<ColorKey, string>;
  variantTypeNames: Record<VariantType, string>;
  units: { cm: string; litre: string };
};

const STATUS: Record<OrderStatus, { label: string; className: string; dot: string }> = {
  awaiting_payment: { label: "Awaiting payment", className: "bg-[#f1ecfa] text-[#5b3c99]", dot: "bg-[#5b3c99]" },
  new: { label: "New", className: "bg-[#fdecec] text-brand", dot: "bg-brand" },
  confirmed: { label: "Confirmed", className: "bg-[#e7eefa] text-[#24508f]", dot: "bg-[#24508f]" },
  ready_for_pickup: { label: "Ready for pickup", className: "bg-[#fff3d6] text-[#7a5300]", dot: "bg-[#c98a00]" },
  shipped: { label: "Shipped", className: "bg-[#fff3d6] text-[#7a5300]", dot: "bg-[#c98a00]" },
  completed: { label: "Completed", className: "bg-[#e6f2ea] text-[#1f6b3a]", dot: "bg-[#1f6b3a]" },
  cancelled: { label: "Cancelled", className: "bg-mist text-steel", dot: "bg-steel" },
};

const PAYMENT: Record<PaymentStatus, { label: string; className: string }> = {
  unpaid: { label: "Unpaid", className: "bg-[#fff3d6] text-[#7a5300]" },
  paid: { label: "Paid", className: "bg-[#e6f2ea] text-[#1f6b3a]" },
  refunded: { label: "Refunded", className: "bg-mist text-steel" },
};

const payMethodName = (m: PayMethod, method: StudioOrder["method"]) =>
  ({
    applepay: "Apple Pay",
    googlepay: "Google Pay",
    payme: "Payme",
    click: "Click",
    cash: method === "pickup" ? "Cash at the store" : "Cash on delivery",
  })[m];

const LANGUAGE = { uz: "Uzbek", ru: "Russian", en: "English" } as const;

/*
 * Node and the browser ship different ICU data, so Intl's own joining text differs
 * ("17 Dec at 16:13" on the server, "17 Dec, 16:13" in the browser) and breaks hydration.
 * Take only the parts from Intl and join them ourselves, so both sides render the same string.
 */
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const tashkentParts = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "numeric",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "Asia/Tashkent",
});
function partsOf(d: Date) {
  const p = Object.fromEntries(tashkentParts.formatToParts(d).map((x) => [x.type, x.value]));
  return { day: Number(p.day), month: MONTHS[Number(p.month) - 1], year: p.year, time: `${p.hour}:${p.minute}` };
}
const dateTime = { format: (d: Date) => { const p = partsOf(d); return `${p.day} ${p.month} ${p.year}, ${p.time}`; } };
const shortDate = { format: (d: Date) => { const p = partsOf(d); return `${p.day} ${p.month}, ${p.time}`; } };
const monthKey = (iso: string) => iso.slice(0, 7);

/** What the customer pays in all: products after codes, plus the delivery fee once it is set. */
const toPay = (o: StudioOrder) => o.total + (o.delivery ?? 0);
/** Staff have something to do: not finished, and not still waiting for the customer to pay online. */
const isOpen = (o: StudioOrder) => o.status !== "completed" && o.status !== "cancelled" && o.status !== "awaiting_payment";
/** Statuses staff can pick. "Awaiting payment" is set only by the checkout, so it shows only while an order has it. */
const pickable = (o: StudioOrder) =>
  orderStatuses.filter(
    (s) => (o.method === "pickup" ? s !== "shipped" : s !== "ready_for_pickup") && (s !== "awaiting_payment" || o.status === s),
  );

/** The one step staff usually take next. */
function nextStep(o: StudioOrder): { to: OrderStatus; label: string } | null {
  if (o.status === "new") return { to: "confirmed", label: "Confirm order" };
  if (o.status === "confirmed") return o.method === "pickup" ? { to: "ready_for_pickup", label: "Ready for pickup" } : { to: "shipped", label: "Mark shipped" };
  if (o.status === "ready_for_pickup") return { to: "completed", label: "Picked up · complete" };
  if (o.status === "shipped") return { to: "completed", label: "Delivered · complete" };
  return null;
}

type StatusFilter = OrderStatus | "all" | "open";
type Sort = "newest" | "oldest" | "total";

/** How often the page asks whether any order changed (a tiny request; the list loads only on a change). */
const CHECK_EVERY_MS = 15_000;

export function OrdersApp({ view, orders: first, version: firstVersion, now: firstNow, canSave, telegram, colorNames, variantTypeNames, units }: Props) {
  const { lang } = useParams<{ lang: string }>();
  const router = useRouter();
  const search = useSearchParams();
  const [refreshing, startRefresh] = useTransition();

  // The orders live here, so new ones are swapped in without reloading the page.
  const [loaded, setLoaded] = useState(first);
  const [now, setNow] = useState(firstNow);
  const version = useRef(firstVersion);
  const reload = useCallback(async () => {
    const r = await reloadOrders();
    if (!r.ok) return;
    setLoaded(r.data.orders);
    setNow(r.data.now);
    version.current = r.data.version;
  }, []);

  // Orders changed here since the page loaded; a refresh brings newer copies from the server.
  const [edited, setEdited] = useState<Record<number, StudioOrder>>({});
  const orders = useMemo(
    () => loaded.map((o) => (edited[o.number] && edited[o.number].updatedAt >= o.updatedAt ? edited[o.number] : o)),
    [loaded, edited],
  );

  const [status, setStatus] = useState<StatusFilter>("all");
  const [payment, setPayment] = useState<PaymentStatus | "all">("all");
  const [method, setMethod] = useState<"all" | "ship" | "pickup">("all");
  const [sort, setSort] = useState<Sort>("newest");
  const [query, setQuery] = useState("");
  const asked = Number(search.get("order"));
  const [selected, setSelected] = useState<number | null>(() =>
    Number.isSafeInteger(asked) && asked > 0 ? asked : (loaded.find((o) => viewOf(o) === view)?.number ?? null),
  );

  // A link to an order on the other page (e.g. from Telegram after it was paid) goes there instead.
  useEffect(() => {
    const target = loaded.find((o) => o.number === asked);
    if (target && viewOf(target) !== view) router.replace(`/${lang}/studio/${viewOf(target)}?order=${asked}`);
  }, [asked, loaded, view, lang, router]);

  // New orders arrive without anyone touching the page: while it's visible, ask every few seconds whether
  // anything changed, and reload just the orders when it did. Coming back to the tab checks at once.
  useEffect(() => {
    let busy = false;
    const check = async () => {
      if (busy || document.visibilityState !== "visible") return;
      busy = true;
      try {
        const r = await ordersVersion();
        if (r.ok && r.data !== version.current) await reload();
      } finally {
        busy = false;
      }
    };
    const id = window.setInterval(check, CHECK_EVERY_MS);
    document.addEventListener("visibilitychange", check);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", check);
    };
  }, [reload]);

  const open = (n: number) => {
    setSelected(n);
    window.history.replaceState(null, "", `?order=${n}`);
  };

  // This page's orders: unpaid ones here, paid ones in the Archive.
  const here = useMemo(() => orders.filter((o) => viewOf(o) === view), [orders, view]);
  const newOrders = useMemo(() => orders.filter((o) => o.status === "new").length, [orders]);

  const counts = useMemo(() => {
    const c: Record<StatusFilter, number> = { all: here.length, open: 0, awaiting_payment: 0, new: 0, confirmed: 0, ready_for_pickup: 0, shipped: 0, completed: 0, cancelled: 0 };
    for (const o of here) {
      c[o.status]++;
      if (isOpen(o)) c.open++;
    }
    return c;
  }, [here]);

  const stats = useMemo(() => {
    const month = monthKey(now);
    // Orders still waiting for an online payment aren't owed yet: they're paid online or cancelled.
    const live = orders.filter((o) => o.status !== "cancelled" && o.status !== "awaiting_payment");
    const unpaid = live.filter((o) => o.payment.status === "unpaid");
    const paidMonth = live.filter((o) => o.payment.status === "paid" && monthKey(o.createdAt) === month);
    const monthOrders = live.filter((o) => monthKey(o.createdAt) === month);
    return {
      waiting: counts.new,
      inProgress: counts.confirmed + counts.ready_for_pickup + counts.shipped,
      unpaidSum: unpaid.reduce((n, o) => n + toPay(o), 0),
      unpaidCount: unpaid.length,
      paidSum: paidMonth.reduce((n, o) => n + toPay(o), 0),
      monthCount: monthOrders.length,
      average: monthOrders.length ? monthOrders.reduce((n, o) => n + o.total, 0) / monthOrders.length : 0,
    };
  }, [orders, counts, now]);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase().replace(/^№|^#/, "");
    const digits = q.replace(/[\s+()-]/g, "");
    const out = here.filter((o) => {
      if (status === "open" ? !isOpen(o) : status !== "all" && o.status !== status) return false;
      if (payment !== "all" && o.payment.status !== payment) return false;
      if (method !== "all" && o.method !== method) return false;
      if (!q) return true;
      const phone = `998${o.customer.phone}`;
      return (
        String(o.number).includes(q) ||
        (digits.length >= 3 && /^\d+$/.test(digits) && phone.includes(digits)) ||
        `${o.customer.firstName} ${o.customer.lastName}`.toLowerCase().includes(q) ||
        o.customer.email.toLowerCase().includes(q) ||
        (o.promo?.code.toLowerCase().includes(q) ?? false) ||
        (o.voucher?.code.toLowerCase().includes(q) ?? false) ||
        o.items.some((i) => i.name.toLowerCase().includes(q))
      );
    });
    if (sort === "oldest") out.reverse();
    if (sort === "total") out.sort((a, b) => toPay(b) - toPay(a));
    return out;
  }, [here, query, status, payment, method, sort]);

  const order = orders.find((o) => o.number === selected) ?? null;

  if (view === "archive") {
    return (
      <ArchiveList
        lang={lang}
        orders={here}
        newOrders={newOrders}
        // Closed unless a link asked for one order (e.g. from Telegram).
        opened={Number.isSafeInteger(asked) && asked > 0 ? asked : null}
        canSave={canSave}
        colorNames={colorNames}
        variantTypeNames={variantTypeNames}
        units={units}
        onSaved={(o) => setEdited((all) => ({ ...all, [o.number]: o }))}
      />
    );
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <StudioNav lang={lang} active={view} newOrders={newOrders} />
        <form action={logout}>
          <button type="submit" className="caption-1 inline-flex items-center gap-2 rounded-full border border-line px-4 py-2 text-ink hover:bg-mist">
            <SignOut weight="bold" className="size-4" /> Sign out
          </button>
        </form>
      </div>

      <header className="mt-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="heading-4 text-ink">Orders</h1>
          <p className="body-6 mt-1 text-ink-soft">
            Orders waiting for payment. Once an order is marked paid it moves to the Archive. Times are Tashkent time; new orders show up by themselves within seconds.
          </p>
        </div>
        <button
          type="button"
          onClick={() => startRefresh(reload)}
          disabled={refreshing}
          className="caption-1 inline-flex items-center gap-2 rounded-full border border-line px-4 py-2 text-ink hover:bg-mist disabled:opacity-60"
        >
          <ArrowClockwise weight="bold" className={`size-4 ${refreshing ? "animate-spin" : ""}`} /> {refreshing ? "Checking…" : "Check for new orders"}
        </button>
      </header>

      {!canSave && (
        <p role="status" className="caption-1 mt-4 rounded-lg bg-[#fff6e0] px-4 py-3 text-ink">
          Supabase isn&apos;t configured here, so orders can&apos;t be loaded or changed.
        </p>
      )}

      <section aria-label="Summary" className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          label="Waiting for you"
          value={String(stats.waiting)}
          hint={stats.waiting ? "New orders to confirm" : "Nothing new"}
          tone={stats.waiting ? "alert" : "plain"}
          onClick={() => setStatus("new")}
        />
        <Stat label="In progress" value={String(stats.inProgress)} hint="Confirmed, ready or on the way" onClick={() => setStatus("open")} />
        <Stat
          label="To collect"
          value={uzs(stats.unpaidSum)}
          hint={`${stats.unpaidCount} unpaid ${stats.unpaidCount === 1 ? "order" : "orders"}`}
          onClick={() => {
            setStatus("all");
            setPayment("unpaid");
          }}
        />
        <Stat
          label="Paid this month"
          value={uzs(stats.paidSum)}
          hint={`${stats.monthCount} ${stats.monthCount === 1 ? "order" : "orders"} · average ${uzs(stats.average)}`}
        />
      </section>

      <TelegramBar state={telegram} />

      <div className="mt-6 flex flex-col gap-3">
        <div role="tablist" aria-label="Status" className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1">
          {(["all", "open", ...orderStatuses] as StatusFilter[]).map((s) => (
            <button
              key={s}
              type="button"
              role="tab"
              aria-selected={status === s}
              onClick={() => setStatus(s)}
              className={`caption-1 inline-flex shrink-0 items-center gap-2 rounded-full px-3.5 py-2 transition-colors duration-200 ${
                status === s ? "bg-ink text-white" : "bg-mist text-ink hover:bg-line"
              }`}
            >
              {s === "all" ? "All" : s === "open" ? "Open" : STATUS[s].label}
              <span className={`caption-3 tabular-nums ${status === s ? "text-white/70" : "text-steel"}`}>{counts[s]}</span>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <label className="relative min-w-60 flex-1">
            <span className="sr-only">Search orders</span>
            <MagnifyingGlass className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-soft" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Order number, name, phone, email, product or code"
              className="body-6 w-full rounded-lg border border-line bg-white py-2 pr-3 pl-9 text-ink"
            />
          </label>
          <Select label="Payment" value={payment} onChange={(v) => setPayment(v as PaymentStatus | "all")}
            options={[["all", "Any payment"], ["unpaid", "Unpaid"], ["refunded", "Refunded"]]} />
          <Select label="Delivery" value={method} onChange={(v) => setMethod(v as "all" | "ship" | "pickup")}
            options={[["all", "Delivery and pickup"], ["ship", "Delivery"], ["pickup", "Pickup"]]} />
          <Select label="Sort" value={sort} onChange={(v) => setSort(v as Sort)}
            options={[["newest", "Newest first"], ["oldest", "Oldest first"], ["total", "Biggest total"]]} />
        </div>
      </div>

      <div className="mt-4 grid items-start gap-6 lg:grid-cols-[400px_minmax(0,1fr)]">
        <ul aria-label="Orders" className="flex flex-col gap-1.5 lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto lg:pr-1">
          {list.length === 0 && (
            <li className="rounded-xl border border-dashed border-line p-8 text-center">
              <Package className="mx-auto size-8 text-steel" />
              <p className="body-6 mt-2 text-ink-soft">
                {here.length ? "No orders match these filters." : "No orders waiting. Paid ones are in the Archive."}
              </p>
            </li>
          )}
          {list.map((o) => (
            <li key={o.number}>
              <OrderRow order={o} active={o.number === order?.number} onOpen={() => open(o.number)} />
            </li>
          ))}
        </ul>

        {order ? (
          <div className="flex min-w-0 flex-col gap-3">
            {viewOf(order) !== view && (
              <p role="status" className="caption-1 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#e7eefa] px-4 py-3 text-[#24508f]">
                {view === "orders" ? "This order is paid, so it has moved to the Archive." : "This order is no longer paid, so it has moved back to Orders."}
                <Link href={`/${lang}/studio/${viewOf(order)}?order=${order.number}`} className="underline underline-offset-2">
                  Open it in {view === "orders" ? "Archive" : "Orders"} →
                </Link>
              </p>
            )}
          <OrderDetail
            key={order.number}
            order={order}
            canSave={canSave}
            colorNames={colorNames}
            variantTypeNames={variantTypeNames}
            units={units}
            onSaved={(o) => setEdited((all) => ({ ...all, [o.number]: o }))}
            onFindCustomer={(phone) => {
              setStatus("all");
              setPayment("all");
              setMethod("all");
              setQuery(phone);
            }}
          />
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-line p-12 text-center">
            <p className="body-6 text-ink-soft">Choose an order to see it here.</p>
          </div>
        )}
      </div>
    </div>
  );
}

type ArchiveProps = {
  lang: string;
  /** Paid orders, newest first. */
  orders: StudioOrder[];
  newOrders: number;
  /** Order to open straight away (from a link). */
  opened: number | null;
  canSave: boolean;
  colorNames: Record<ColorKey, string>;
  variantTypeNames: Record<VariantType, string>;
  units: { cm: string; litre: string };
  onSaved: (o: StudioOrder) => void;
};

/**
 * The Archive: paid orders as a plain list, each with its actions on the row (status, mark unpaid, edit).
 * "Edit" opens the full order under its row, with everything the Orders page can change.
 */
function ArchiveList({ lang, orders, newOrders, opened, canSave, colorNames, variantTypeNames, units, onSaved }: ArchiveProps) {
  const [open, setOpen] = useState<number | null>(opened);
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState<number | null>(null);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string; number?: number } | null>(null);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase().replace(/^№|^#/, "");
    const digits = q.replace(/[\s+()-]/g, "");
    if (!q) return orders;
    return orders.filter(
      (o) =>
        String(o.number).includes(q) ||
        (digits.length >= 3 && /^\d+$/.test(digits) && `998${o.customer.phone}`.includes(digits)) ||
        `${o.customer.firstName} ${o.customer.lastName}`.toLowerCase().includes(q),
    );
  }, [orders, query]);

  const change = async (o: StudioOrder, c: OrderChange, done: string) => {
    if (!canSave) return;
    setBusy(o.number);
    setMessage(null);
    const r = await updateOrder(o.number, c);
    setBusy(null);
    if (!r.ok) return setMessage({ tone: "error", text: r.error });
    onSaved(r.data);
    setMessage({ tone: "ok", text: done, number: r.data.payment.status === "paid" ? undefined : o.number });
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <StudioNav lang={lang} active="archive" newOrders={newOrders} />
        <form action={logout}>
          <button type="submit" className="caption-1 inline-flex items-center gap-2 rounded-full border border-line px-4 py-2 text-ink hover:bg-mist">
            <SignOut weight="bold" className="size-4" /> Sign out
          </button>
        </form>
      </div>

      <header className="mt-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="heading-4 text-ink">Archive</h1>
          <p className="body-6 mt-1 text-ink-soft">
            {orders.length} paid {orders.length === 1 ? "order" : "orders"}. Marking one unpaid moves it back to Orders.
          </p>
        </div>
        <label className="relative w-full sm:w-72">
          <span className="sr-only">Find an order</span>
          <MagnifyingGlass className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-soft" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Number, name or phone"
            className="body-6 w-full rounded-lg border border-line bg-white py-2 pr-3 pl-9 text-ink"
          />
        </label>
      </header>

      {message && (
        <p
          role={message.tone === "error" ? "alert" : "status"}
          className={`caption-1 mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg px-4 py-2.5 ${
            message.tone === "error" ? "bg-[#fdecec] text-brand" : "bg-[#e6f2ea] text-[#1f6b3a]"
          }`}
        >
          {message.text}
          {message.number && (
            <Link href={`/${lang}/studio/orders?order=${message.number}`} className="underline underline-offset-2">
              Open it in Orders →
            </Link>
          )}
        </p>
      )}

      <ul aria-label="Paid orders" className="mt-6 flex flex-col divide-y divide-line rounded-2xl border border-line bg-white">
        {list.length === 0 && (
          <li className="body-6 p-8 text-center text-ink-soft">{orders.length ? "No paid orders match." : "No paid orders yet."}</li>
        )}
        {list.map((o) => {
          const pieces = o.items.filter((i) => !i.gift).reduce((n, i) => n + i.qty, 0);
          const isOpenRow = open === o.number;
          return (
            <li key={o.number}>
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-4 py-3 md:grid-cols-[7rem_minmax(0,1fr)_9rem_8rem_auto]">
                <div>
                  <p className="title-3 text-ink tabular-nums">№{o.number}</p>
                  <p className="caption-3 text-steel">{shortDate.format(new Date(o.createdAt))}</p>
                </div>
                <div className="min-w-0 max-md:order-3 max-md:col-span-2">
                  <p className="body-6 truncate text-ink">
                    {o.customer.firstName} {o.customer.lastName}
                  </p>
                  <p className="caption-3 text-steel">
                    {intlPhone(o.customer.phone)} · {pieces} {pieces === 1 ? "item" : "items"} · {o.method === "ship" ? "Delivery" : "Pickup"}
                  </p>
                </div>
                <div className="text-right md:text-left">
                  <p className="body-6 font-medium text-ink tabular-nums">{uzs(toPay(o))}</p>
                  <p className="caption-3 text-steel">{payMethodName(o.payment.method, o.method)}</p>
                </div>
                <label className="max-md:order-4 max-md:col-span-2">
                  <span className="sr-only">Status of order {o.number}</span>
                  <select
                    value={o.status}
                    disabled={!canSave || busy !== null}
                    onChange={(e) => change(o, { status: e.target.value as OrderStatus }, `Order №${o.number}: ${STATUS[e.target.value as OrderStatus].label.toLowerCase()}.`)}
                    className={`caption-1 w-full rounded-full border-0 px-3 py-1.5 ${STATUS[o.status].className}`}
                  >
                    {pickable(o).map((s) => (
                        <option key={s} value={s}>
                          {STATUS[s].label}
                        </option>
                      ))}
                  </select>
                </label>
                <div className="flex items-center justify-end gap-1.5 max-md:order-5 max-md:col-span-2 max-md:[&>button]:flex-1">
                  <button
                    type="button"
                    disabled={!canSave || busy !== null}
                    onClick={() => change(o, { payment: "unpaid" }, `Order №${o.number} is unpaid again and back in Orders.`)}
                    className="caption-1 rounded-full border border-line px-3 py-1.5 text-ink hover:bg-mist disabled:opacity-50"
                  >
                    {busy === o.number ? "Saving…" : "Mark unpaid"}
                  </button>
                  <button
                    type="button"
                    aria-expanded={isOpenRow}
                    onClick={() => {
                      setOpen(isOpenRow ? null : o.number);
                      window.history.replaceState(null, "", isOpenRow ? "?" : `?order=${o.number}`);
                    }}
                    className={`caption-1 inline-flex items-center justify-center gap-1.5 rounded-full px-3 py-1.5 ${
                      isOpenRow ? "bg-ink text-white" : "border border-line text-ink hover:bg-mist"
                    }`}
                  >
                    <NotePencil className="size-4" /> {isOpenRow ? "Close" : "Edit"}
                  </button>
                </div>
              </div>
              {isOpenRow && (
                <div className="border-t border-line bg-mist/40 p-4">
                  <OrderDetail
                    order={o}
                    canSave={canSave}
                    colorNames={colorNames}
                    variantTypeNames={variantTypeNames}
                    units={units}
                    onSaved={(next) => {
                      onSaved(next);
                      // Marked unpaid or refunded from here: the row leaves the archive, so say where it went.
                      if (next.payment.status !== "paid") {
                        setMessage({ tone: "ok", text: `Order №${next.number} is no longer paid and is back in Orders.`, number: next.number });
                      }
                    }}
                    onFindCustomer={(phone) => setQuery(phone)}
                  />
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Stat({ label, value, hint, tone = "plain", onClick }: { label: string; value: string; hint: string; tone?: "plain" | "alert"; onClick?: () => void }) {
  const body = (
    <>
      <span className="caption-1 flex items-center gap-2 text-ink-soft">
        {tone === "alert" && <span className="size-2 animate-pulse rounded-full bg-brand" aria-hidden />}
        {label}
      </span>
      <span className={`title-2 mt-2 block tabular-nums ${tone === "alert" ? "text-brand" : "text-ink"}`}>{value}</span>
      <span className="caption-3 mt-1 block text-steel">{hint}</span>
    </>
  );
  const cls = `rounded-2xl border p-4 text-left ${tone === "alert" ? "border-brand/30 bg-[#fff7f7]" : "border-line bg-white"}`;
  return onClick ? (
    <button type="button" onClick={onClick} className={`${cls} transition-colors duration-200 hover:border-ink/30`}>
      {body}
    </button>
  ) : (
    <div className={cls}>{body}</div>
  );
}

function Select({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: [string, string][] }) {
  return (
    <label>
      <span className="sr-only">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} className="body-6 h-full rounded-lg border border-line bg-white px-3 py-2 text-ink">
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </label>
  );
}

function Badge({ className, children }: { className: string; children: React.ReactNode }) {
  return <span className={`caption-3 inline-flex items-center gap-1 rounded-full px-2 py-0.5 whitespace-nowrap ${className}`}>{children}</span>;
}

function Thumb({ src, size = "size-10" }: { src: string | null; size?: string }) {
  return (
    <span className={`relative ${size} shrink-0 overflow-hidden rounded-md border border-line bg-mist`}>
      {src ? (
        <Image src={src} alt="" fill sizes="64px" className="object-contain p-0.5 mix-blend-multiply" />
      ) : (
        <ImageBroken aria-hidden className="absolute inset-0 m-auto size-4 text-steel" />
      )}
    </span>
  );
}

function OrderRow({ order: o, active, onOpen }: { order: StudioOrder; active: boolean; onOpen: () => void }) {
  const bought = o.items.filter((i) => !i.gift);
  const pieces = bought.reduce((n, i) => n + i.qty, 0);
  const hasGift = o.items.some((i) => i.gift);
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-current={active}
      className={`w-full rounded-xl border p-3 text-left transition-colors duration-200 ${
        active ? "border-ink bg-white shadow-sm" : "border-line bg-white hover:border-ink/30"
      }`}
    >
      <span className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2">
          {o.status === "new" && <span className="size-2 rounded-full bg-brand" aria-hidden />}
          <span className="title-3 text-ink tabular-nums">№{o.number}</span>
        </span>
        <span className="caption-3 text-steel">{shortDate.format(new Date(o.createdAt))}</span>
      </span>
      <span className="mt-1 flex items-center justify-between gap-2">
        <span className="body-6 truncate text-ink">
          {o.customer.firstName} {o.customer.lastName}
        </span>
        <span className="body-6 shrink-0 font-medium text-ink tabular-nums">{uzs(toPay(o))}</span>
      </span>
      <span className="mt-2 flex items-center gap-2">
        <span className="flex -space-x-2">
          {bought.slice(0, 3).map((i, k) => (
            <Thumb key={k} src={i.image} size="size-8" />
          ))}
        </span>
        <span className="caption-3 truncate text-steel">
          {pieces} {pieces === 1 ? "item" : "items"}
          {bought.length > 3 ? ` · +${bought.length - 3} more` : ""}
        </span>
      </span>
      <span className="mt-2 flex flex-wrap items-center gap-1">
        <Badge className={STATUS[o.status].className}>{STATUS[o.status].label}</Badge>
        <Badge className={PAYMENT[o.payment.status].className}>{PAYMENT[o.payment.status].label}</Badge>
        <Badge className="bg-mist text-ink-soft">
          {o.method === "ship" ? <Truck className="size-3" /> : <Storefront className="size-3" />}
          {o.method === "ship" ? "Delivery" : "Pickup"}
        </Badge>
        {o.payment.method === "cash" && (
          <Badge className="bg-mist text-ink-soft">
            <Money className="size-3" /> Cash
          </Badge>
        )}
        {hasGift && (
          <Badge className="bg-[#f3ecfb] text-[#5b2a86]">
            <Gift className="size-3" /> Gift
          </Badge>
        )}
        {(o.promo || o.voucher) && (
          <Badge className="bg-[#e7eefa] text-[#24508f]">
            <Tag className="size-3" /> Code
          </Badge>
        )}
      </span>
    </button>
  );
}

type DetailProps = {
  order: StudioOrder;
  canSave: boolean;
  colorNames: Record<ColorKey, string>;
  variantTypeNames: Record<VariantType, string>;
  units: { cm: string; litre: string };
  onSaved: (o: StudioOrder) => void;
  onFindCustomer: (phone: string) => void;
};

function OrderDetail({ order: o, canSave, colorNames, variantTypeNames, units, onSaved, onFindCustomer }: DetailProps) {
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  const change = async (key: string, c: OrderChange, done: string) => {
    if (!canSave) return;
    setBusy(key);
    setMessage(null);
    const r = await updateOrder(o.number, c);
    setBusy(null);
    if (r.ok) {
      onSaved(r.data);
      setMessage({ tone: "ok", text: done });
    } else setMessage({ tone: "error", text: r.error });
  };

  const step = nextStep(o);
  const bought = o.items.filter((i) => !i.gift);
  const gifts = o.items.filter((i) => i.gift);

  return (
    <article aria-label={`Order ${o.number}`} className="flex min-w-0 flex-col gap-4">
      <header className="rounded-2xl border border-line bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="heading-5 text-ink tabular-nums">Order №{o.number}</h2>
              <Badge className={STATUS[o.status].className}>{STATUS[o.status].label}</Badge>
              <Badge className={PAYMENT[o.payment.status].className}>{PAYMENT[o.payment.status].label}</Badge>
            </div>
            <p className="caption-1 mt-1 text-ink-soft">
              Placed {dateTime.format(new Date(o.createdAt))} · site in {LANGUAGE[o.locale]}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {step && (
              <button
                type="button"
                disabled={!canSave || busy !== null}
                onClick={() => change("step", { status: step.to }, `Order marked ${STATUS[step.to].label.toLowerCase()}.`)}
                className="caption-1 inline-flex items-center gap-2 rounded-full bg-ink px-4 py-2.5 text-white transition-opacity duration-300 hover:opacity-80 disabled:opacity-50"
              >
                <Check weight="bold" className="size-4" /> {busy === "step" ? "Saving…" : step.label}
              </button>
            )}
            {isOpen(o) && (
              <button
                type="button"
                disabled={!canSave || busy !== null}
                onClick={() => {
                  if (window.confirm(`Cancel order №${o.number}? The customer sees it as cancelled on their profile.`)) {
                    void change("cancel", { status: "cancelled" }, "Order cancelled.");
                  }
                }}
                className="caption-1 inline-flex items-center gap-2 rounded-full border border-line px-4 py-2.5 text-brand hover:bg-[#fdecec] disabled:opacity-50"
              >
                <XCircle weight="bold" className="size-4" /> Cancel order
              </button>
            )}
            <label>
              <span className="sr-only">Set status</span>
              <select
                value={o.status}
                disabled={!canSave || busy !== null}
                onChange={(e) => change("status", { status: e.target.value as OrderStatus }, "Status changed.")}
                className="caption-1 rounded-full border border-line bg-white px-3 py-2.5 text-ink"
              >
                {pickable(o).map((s) => (
                    <option key={s} value={s}>
                      {STATUS[s].label}
                    </option>
                  ))}
              </select>
            </label>
          </div>
        </div>
        <Progress order={o} />
        {message && (
          <p role={message.tone === "error" ? "alert" : "status"} className={`caption-1 mt-4 rounded-lg px-3 py-2 ${message.tone === "error" ? "bg-[#fdecec] text-brand" : "bg-[#e6f2ea] text-[#1f6b3a]"}`}>
            {message.text}
          </p>
        )}
      </header>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-4">
          <Card title={`Items · ${bought.reduce((n, i) => n + i.qty, 0)}`} icon={<Package className="size-4" />}>
            <ul className="divide-y divide-line">
              {bought.map((i, k) => (
                <li key={k} className="flex gap-3 py-3 first:pt-0">
                  <Thumb src={i.image} size="size-16" />
                  <div className="min-w-0 flex-1">
                    <p className="body-6 font-medium text-ink">{i.name}</p>
                    <p className="caption-3 mt-0.5 flex flex-wrap items-center gap-x-2 text-steel">
                      {i.variant && (
                        <span>
                          {variantTypeNames[i.variant.type]} {sizeLabel(i.variant, units)}
                          {i.variant.code ? ` · ${i.variant.code}` : ""}
                        </span>
                      )}
                      {i.color && (
                        <span className="inline-flex items-center gap-1">
                          <span className="size-2.5 rounded-full border border-line" style={{ background: colorSwatch[i.color as ColorKey] ?? "#ccc" }} />
                          {colorNames[i.color as ColorKey] ?? i.color}
                        </span>
                      )}
                      <span className="font-mono">{i.slug}</span>
                    </p>
                    {i.listPrice && <Badge className="mt-1 bg-[#fdecec] text-brand">Offer price · was {uzs(i.listPrice)}</Badge>}
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="body-6 font-medium text-ink tabular-nums">{uzs(i.total)}</p>
                    <p className="caption-3 text-steel tabular-nums">
                      {i.qty} × {uzs(i.unitPrice)}
                    </p>
                    {i.listPrice && <p className="caption-3 text-steel line-through tabular-nums">{uzs(i.listPrice * i.qty)}</p>}
                  </div>
                </li>
              ))}
            </ul>
            {gifts.length > 0 && (
              <div className="mt-3 rounded-xl bg-[#f7f2fc] p-3">
                <p className="caption-1 flex items-center gap-2 text-[#5b2a86]">
                  <Gift weight="bold" className="size-4" /> Free gift — pack it with the order
                </p>
                <ul className="mt-2 flex flex-col gap-2">
                  {gifts.map((i, k) => (
                    <li key={k} className="flex items-center gap-3">
                      <Thumb src={i.image} size="size-12" />
                      <span className="body-6 min-w-0 flex-1 text-ink">{i.name}</span>
                      <span className="caption-1 text-ink tabular-nums">× {i.qty}</span>
                      <span className="caption-1 text-[#5b2a86]">0 so‘m</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Card>

          <Card title="Money" icon={<CreditCard className="size-4" />}>
            <dl className="flex flex-col gap-2">
              <Line label="Products" value={uzs(o.subtotal)} />
              {o.offerSavings > 0 && <Line label="Offer discounts (already in the prices)" value={`−${uzs(o.offerSavings)}`} soft />}
              {o.promo && (
                <Line
                  label={
                    <span className="inline-flex items-center gap-1.5">
                      <Tag className="size-3.5" /> Promo code <code className="rounded bg-mist px-1.5">{o.promo.code}</code>
                      {o.promo.percent ? ` −${o.promo.percent}%` : ""}
                    </span>
                  }
                  value={`−${uzs(o.promo.off)}`}
                />
              )}
              {o.voucher && (
                <Line
                  label={
                    <span className="inline-flex items-center gap-1.5">
                      <Ticket className="size-3.5" /> Gift voucher <code className="rounded bg-mist px-1.5">{o.voucher.code}</code>
                    </span>
                  }
                  value={`−${uzs(o.voucher.off)}`}
                />
              )}
              {o.method === "ship" ? (
                <DeliveryFee order={o} canSave={canSave} busy={busy !== null} onSave={(fee) => change("delivery", { delivery: fee }, fee === null ? "Delivery fee cleared." : "Delivery fee saved.")} />
              ) : (
                <Line label="Pickup" value="Free" />
              )}
              <div className="mt-1 flex items-baseline justify-between border-t border-line pt-3">
                <dt className="title-3 text-ink">To pay</dt>
                <dd className="title-2 text-ink tabular-nums">
                  {uzs(toPay(o))}
                  {o.method === "ship" && o.delivery === null && <span className="caption-3 block text-right text-steel">+ delivery fee</span>}
                </dd>
              </div>
            </dl>
          </Card>

          <Timeline order={o} />
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          <Card title="Payment" icon={<Money className="size-4" />}>
            <p className="body-6 text-ink">{payMethodName(o.payment.method, o.method)}</p>
            <div className="mt-2 flex items-center gap-2">
              <Badge className={PAYMENT[o.payment.status].className}>{PAYMENT[o.payment.status].label}</Badge>
              {o.payment.online ? (
                <span className="caption-3 text-steel">
                  {o.payment.status === "unpaid"
                    ? `${payMethodName(o.payment.method, o.method)} marks it paid by itself once the customer pays, and it then appears as a new order.`
                    : o.payment.method === "click"
                      ? "To refund a Click payment, cancel it in the Click merchant cabinet, then mark the order Refunded here: Click doesn’t tell the site."
                      : "To refund a Payme payment, cancel it in the Payme Business cabinet: the order then shows as refunded here."}
                </span>
              ) : (
                o.payment.method !== "cash" &&
                o.payment.status === "unpaid" && (
                  <span className="caption-3 text-steel">Online payments aren&apos;t connected yet: check it arrived, then mark it paid.</span>
                )
              )}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {o.payment.status !== "paid" && (
                <button
                  type="button"
                  disabled={!canSave || busy !== null}
                  onClick={() => change("paid", { payment: "paid" }, "Marked paid.")}
                  className="caption-1 inline-flex items-center gap-2 rounded-full bg-[#1f6b3a] px-4 py-2 text-white hover:opacity-90 disabled:opacity-50"
                >
                  <CheckCircle weight="bold" className="size-4" /> {busy === "paid" ? "Saving…" : `Mark paid · ${uzs(toPay(o))}`}
                </button>
              )}
              {o.payment.status === "paid" && (
                <>
                  <button
                    type="button"
                    disabled={!canSave || busy !== null}
                    onClick={() => change("unpaid", { payment: "unpaid" }, "Marked unpaid.")}
                    className="caption-1 rounded-full border border-line px-4 py-2 text-ink hover:bg-mist disabled:opacity-50"
                  >
                    Mark unpaid
                  </button>
                  <button
                    type="button"
                    disabled={!canSave || busy !== null}
                    onClick={() => {
                      if (window.confirm(`Mark order №${o.number} as refunded? Only do this once the money is back with the customer.`)) {
                        void change("refund", { payment: "refunded" }, "Marked refunded.");
                      }
                    }}
                    className="caption-1 inline-flex items-center gap-2 rounded-full border border-line px-4 py-2 text-ink hover:bg-mist disabled:opacity-50"
                  >
                    <ArrowCounterClockwise className="size-4" /> Refunded
                  </button>
                </>
              )}
            </div>
          </Card>

          <Card title="Customer" icon={<Phone className="size-4" />}>
            <p className="body-6 font-medium text-ink">
              {o.customer.firstName} {o.customer.lastName}
            </p>
            <div className="mt-2 flex flex-col gap-1.5">
              <Contact href={`tel:+998${o.customer.phone}`} icon={<Phone className="size-4" />} text={intlPhone(o.customer.phone)} copy={`+998${o.customer.phone}`} />
              <Contact href={`mailto:${o.customer.email}`} icon={<EnvelopeSimple className="size-4" />} text={o.customer.email} copy={o.customer.email} />
            </div>
            <p className="caption-3 mt-3 text-steel">
              {o.customer.orders === 1 ? (
                "First order"
              ) : (
                <button type="button" onClick={() => onFindCustomer(o.customer.phone)} className="text-ink underline underline-offset-2">
                  {o.customer.orders} orders from this customer
                </button>
              )}
              {" · "}writes in {LANGUAGE[o.locale]}
            </p>
          </Card>

          <Card title={o.method === "ship" ? "Delivery" : "Pickup"} icon={o.method === "ship" ? <Truck className="size-4" /> : <Storefront className="size-4" />}>
            {o.method === "ship" ? (
              <Address order={o} />
            ) : (
              <p className="body-6 text-ink">{o.pickup?.address ?? o.pickup?.store}</p>
            )}
          </Card>

          <StaffNote order={o} canSave={canSave} busy={busy !== null} onSave={(note) => change("note", { note }, note ? "Note saved." : "Note removed.")} />
        </div>
      </div>
    </article>
  );
}

function Card({ title, icon, children }: { title: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-line bg-white p-5">
      <h3 className="caption-1 mb-3 flex items-center gap-2 text-ink-soft">
        {icon} {title}
      </h3>
      {children}
    </section>
  );
}

function Line({ label, value, soft }: { label: React.ReactNode; value: React.ReactNode; soft?: boolean }) {
  return (
    <div className={`flex items-baseline justify-between gap-4 ${soft ? "text-steel" : "text-ink"}`}>
      <dt className="body-6">{label}</dt>
      <dd className="body-6 shrink-0 tabular-nums">{value}</dd>
    </div>
  );
}

function CopyButton({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={() => {
        void navigator.clipboard?.writeText(text).then(() => {
          setDone(true);
          window.setTimeout(() => setDone(false), 1500);
        });
      }}
      className="rounded-md p-1 text-steel hover:bg-mist hover:text-ink"
    >
      {done ? <Check className="size-4 text-[#1f6b3a]" /> : <Copy className="size-4" />}
    </button>
  );
}

function Contact({ href, icon, text, copy }: { href: string; icon: React.ReactNode; text: string; copy: string }) {
  return (
    <span className="flex items-center gap-2">
      <a href={href} className="body-6 inline-flex min-w-0 items-center gap-2 text-ink hover:underline">
        <span className="text-steel">{icon}</span>
        <span className="truncate">{text}</span>
      </a>
      <CopyButton text={copy} label={`Copy ${text}`} />
    </span>
  );
}

function Address({ order: o }: { order: StudioOrder }) {
  const a = o.address;
  const full = [a.region, a.city, [a.street, a.house].filter(Boolean).join(" "), a.apartment ? `apt. ${a.apartment}` : null].filter(Boolean).join(", ");
  return (
    <div>
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1">
        {(
          [
            ["Region", a.region],
            ["City / district", a.city],
            ["Street", a.street],
            ["House", a.house],
            ["Apartment", a.apartment],
          ] as const
        ).map(([k, v]) =>
          v ? (
            <div key={k} className="contents">
              <dt className="caption-3 pt-0.5 text-steel">{k}</dt>
              <dd className="body-6 text-ink">{v}</dd>
            </div>
          ) : null,
        )}
      </dl>
      {a.note && (
        <p className="body-6 mt-3 rounded-lg bg-[#fff6e0] px-3 py-2 text-ink">
          <span className="caption-3 block text-[#7a5300]">Note for the courier</span>
          {a.note}
        </p>
      )}
      <div className="mt-3 flex items-center gap-2">
        <span className="caption-3 text-steel">Copy address</span>
        <CopyButton text={full} label="Copy the address" />
      </div>
    </div>
  );
}

function DeliveryFee({ order: o, canSave, busy, onSave }: { order: StudioOrder; canSave: boolean; busy: boolean; onSave: (fee: number | null) => void }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(o.delivery === null ? "" : String(o.delivery));
  if (!editing) {
    return (
      <div className="flex items-baseline justify-between gap-4">
        <dt className="body-6 text-ink">Delivery</dt>
        <dd className="body-6 flex items-center gap-2 tabular-nums">
          {o.delivery === null ? <span className="text-[#7a5300]">Not set yet</span> : <span className="text-ink">{o.delivery === 0 ? "Free" : uzs(o.delivery)}</span>}
          {canSave && (
            <button type="button" onClick={() => setEditing(true)} className="caption-3 rounded-full border border-line px-2.5 py-0.5 text-ink hover:bg-mist">
              {o.delivery === null ? "Set fee" : "Change"}
            </button>
          )}
        </dd>
      </div>
    );
  }
  const n = Number(value.replace(/\s/g, ""));
  const valid = value.trim() === "" || (Number.isSafeInteger(n) && n >= 0);
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <dt className="body-6 text-ink">
        <label htmlFor="delivery-fee">Delivery fee</label>
      </dt>
      <dd>
      <form
        className="flex items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!valid) return;
          onSave(value.trim() === "" ? null : n);
          setEditing(false);
        }}
      >
        <input
          id="delivery-fee"
          inputMode="numeric"
          autoFocus
          value={value}
          onChange={(e) => setValue(e.target.value.replace(/[^\d\s]/g, ""))}
          placeholder="0 for free"
          aria-invalid={!valid}
          className="body-6 w-32 rounded-lg border border-line px-2 py-1 text-right text-ink tabular-nums"
        />
        <span className="caption-3 text-steel">so‘m</span>
        <button type="submit" disabled={!valid || busy} className="caption-3 rounded-full bg-ink px-3 py-1 text-white disabled:opacity-50">
          Save
        </button>
        <button type="button" aria-label="Cancel" onClick={() => setEditing(false)} className="rounded-full p-1 text-steel hover:bg-mist">
          <X className="size-4" />
        </button>
      </form>
      </dd>
    </div>
  );
}

function StaffNote({ order: o, canSave, busy, onSave }: { order: StudioOrder; canSave: boolean; busy: boolean; onSave: (note: string) => void }) {
  const [value, setValue] = useState(o.staffNote);
  const dirty = value.trim() !== o.staffNote.trim();
  return (
    <Card title="Staff note" icon={<NotePencil className="size-4" />}>
      <label htmlFor="staff-note" className="sr-only">
        Staff note
      </label>
      <textarea
        id="staff-note"
        value={value}
        onChange={(e) => setValue(e.target.value.slice(0, 2000))}
        rows={3}
        placeholder="Only staff see this, e.g. “Called, delivers Friday after 18:00”"
        className="body-6 w-full rounded-lg border border-line px-3 py-2 text-ink"
      />
      <div className="mt-2 flex items-center justify-between">
        <span className="caption-3 text-steel">Never shown to the customer</span>
        <button
          type="button"
          disabled={!canSave || busy || !dirty}
          onClick={() => onSave(value)}
          className="caption-1 shrink-0 rounded-full bg-ink px-4 py-1.5 whitespace-nowrap text-white disabled:opacity-40"
        >
          Save note
        </button>
      </div>
    </Card>
  );
}

/** Placed → Confirmed → Ready / Shipped → Completed, with the current step highlighted. */
function Progress({ order: o }: { order: StudioOrder }) {
  if (o.status === "awaiting_payment") {
    return (
      <p className="caption-1 mt-5 flex items-center gap-2 rounded-lg bg-[#f1ecfa] px-3 py-2 text-[#5b3c99]">
        <Clock className="size-4 shrink-0" /> Waiting for the customer to pay on {payMethodName(o.payment.method, o.method)}. Nothing to prepare yet: it becomes a new
        order once paid, and is cancelled by itself if still unpaid 24 hours after it was placed.
      </p>
    );
  }
  if (o.status === "cancelled") {
    return (
      <p className="caption-1 mt-5 flex items-center gap-2 rounded-lg bg-mist px-3 py-2 text-steel">
        <XCircle className="size-4" /> This order was cancelled.
      </p>
    );
  }
  const steps: { key: OrderStatus; label: string }[] = [
    { key: "new", label: "Placed" },
    { key: "confirmed", label: "Confirmed" },
    o.method === "pickup" ? { key: "ready_for_pickup", label: "Ready for pickup" } : { key: "shipped", label: "Shipped" },
    { key: "completed", label: "Completed" },
  ];
  const at = steps.findIndex((s) => s.key === o.status);
  return (
    <ol className="mt-5 grid grid-cols-4 gap-2">
      {steps.map((s, k) => (
        <li key={s.key}>
          <span className={`block h-1.5 rounded-full ${k <= at ? (o.status === "completed" ? "bg-[#1f6b3a]" : "bg-ink") : "bg-mist"}`} />
          <span className={`caption-3 mt-1.5 block ${k <= at ? "text-ink" : "text-steel"}`}>{s.label}</span>
        </li>
      ))}
    </ol>
  );
}

function eventText(e: OrderEvent): string {
  const status = (v: string | null) => (v && v in STATUS ? STATUS[v as OrderStatus].label : (v ?? "—"));
  const pay = (v: string | null) => (v && v in PAYMENT ? PAYMENT[v as PaymentStatus].label : (v ?? "—"));
  const fee = (v: string | null) => (v === null ? "not set" : v === "0" ? "free" : uzs(Number(v)));
  switch (e.kind) {
    case "status":
      return `Status: ${status(e.from)} → ${status(e.to)}`;
    case "payment":
      return `Payment: ${pay(e.from)} → ${pay(e.to)}`;
    case "delivery":
      return `Delivery fee: ${fee(e.from)} → ${fee(e.to)}`;
    case "note":
      return e.to ? `Note: “${e.to}”` : "Note removed";
  }
}

function Timeline({ order: o }: { order: StudioOrder }) {
  const entries = [
    { at: o.createdAt, text: `Order placed on the site · ${payMethodName(o.payment.method, o.method)}`, first: true },
    ...o.events.map((e) => ({ at: e.at, text: eventText(e), first: false })),
  ].reverse();
  return (
    <Card title="History" icon={<ArrowClockwise className="size-4" />}>
      <ol className="flex flex-col">
        {entries.map((e, k) => (
          <li key={k} className="relative flex gap-3 pb-4 last:pb-0">
            {k < entries.length - 1 && <span className="absolute top-3 left-[5px] h-full w-px bg-line" aria-hidden />}
            <span className={`relative mt-1.5 size-[11px] shrink-0 rounded-full border-2 border-white ${k === 0 ? "bg-ink" : "bg-line"}`} />
            <div className="min-w-0">
              <p className="body-6 text-ink [overflow-wrap:anywhere]">{e.text}</p>
              <p className="caption-3 text-steel">{dateTime.format(new Date(e.at))}</p>
            </div>
          </li>
        ))}
      </ol>
    </Card>
  );
}

function TelegramBar({ state }: { state: TelegramState }) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [chats, setChats] = useState<{ id: string; title: string; type: string }[] | null>(null);

  const test = async () => {
    setBusy(true);
    const r = await sendTelegramTest();
    setBusy(false);
    setNote(r.ok ? { tone: "ok", text: `Test message sent to ${r.data.sent} of ${r.data.of} chats. Check Telegram.` } : { tone: "error", text: r.error });
  };
  const find = async () => {
    setBusy(true);
    const r = await findTelegramChats();
    setBusy(false);
    if (r.ok) {
      setChats(r.data);
      setNote(r.data.length ? null : { tone: "error", text: "No chats yet. Add the bot to your staff group, send any message there, then try again." });
    } else setNote({ tone: "error", text: r.error });
  };

  return (
    <section aria-label="Telegram alerts" className="mt-4 rounded-2xl border border-line bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="body-6 flex items-center gap-2 text-ink">
          <TelegramLogo weight="fill" className="size-5 text-[#229ed9]" />
          {state === "on" ? (
            <>
              <span className="font-medium">Telegram alerts are on.</span>
              <span className="text-ink-soft">Every new order is sent to your staff chat.</span>
            </>
          ) : (
            <>
              <span className="font-medium">Telegram alerts are off.</span>
              <span className="text-ink-soft">
                {state === "no-token" ? "Add the bot's token to switch them on." : "The bot is set up: now add the staff chat id."}
              </span>
            </>
          )}
        </p>
        <div className="flex gap-2">
          {state !== "no-token" && (
            <button type="button" onClick={find} disabled={busy} className="caption-1 rounded-full border border-line px-4 py-2 text-ink hover:bg-mist disabled:opacity-50">
              Find chat id
            </button>
          )}
          {state === "on" && (
            <button type="button" onClick={test} disabled={busy} className="caption-1 rounded-full bg-[#229ed9] px-4 py-2 text-white hover:opacity-90 disabled:opacity-50">
              {busy ? "Sending…" : "Send a test message"}
            </button>
          )}
        </div>
      </div>
      {state !== "on" && (
        <ol className="caption-1 mt-3 list-decimal space-y-1 pl-5 text-ink-soft">
          <li>In Telegram, open @BotFather, send /newbot and follow the steps. It gives you the bot&apos;s token.</li>
          <li>
            Put it in <code>TELEGRAM_BOT_TOKEN</code> in <code>.env.local</code> and in Vercel&apos;s environment variables, then restart.
          </li>
          <li>Make a staff group in Telegram, add the bot to it and send any message in the group.</li>
          <li>
            Press “Find chat id” here and put that number in <code>TELEGRAM_CHAT_ID</code> (several are separated by commas). Restart again.
          </li>
        </ol>
      )}
      {chats && chats.length > 0 && (
        <ul className="mt-3 flex flex-col gap-1">
          {chats.map((c) => (
            <li key={c.id} className="caption-1 flex items-center gap-2 rounded-lg bg-mist px-3 py-2 text-ink">
              <span className="min-w-0 flex-1 truncate">
                {c.title} <span className="text-steel">· {c.type}</span>
              </span>
              <code className="tabular-nums">{c.id}</code>
              <CopyButton text={c.id} label={`Copy chat id ${c.id}`} />
            </li>
          ))}
        </ul>
      )}
      {note && (
        <p role={note.tone === "error" ? "alert" : "status"} className={`caption-1 mt-3 rounded-lg px-3 py-2 ${note.tone === "error" ? "bg-[#fdecec] text-brand" : "bg-[#e6f2ea] text-[#1f6b3a]"}`}>
          {note.text}
        </p>
      )}
    </section>
  );
}
