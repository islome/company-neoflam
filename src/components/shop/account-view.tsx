"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  CaretDown,
  CaretRight,
  Gift,
  GlobeSimple,
  Handbag,
  Heart,
  Package,
  Storefront,
  Truck,
  User,
} from "@phosphor-icons/react";
import { locales, localeLabels, type Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/uz";
import type { Store } from "@/config/site";
import { deviceId, useShop } from "@/lib/shop-store";
import { storeTitle } from "@/components/stores/store-locator";
import { formatPrice } from "@/lib/catalog/format-price";
import { sizeLabel } from "@/lib/catalog/variant-label";
import { getMyOrders, type MyAccount, type MyOrder, type OrderStatus } from "@/app/[lang]/account/actions";

type Props = {
  lang: Locale;
  stores: Store[];
  t: Dictionary["account"];
  shop: Dictionary["shop"];
  storesT: Dictionary["stores"];
  catalog: Dictionary["catalog"];
  detail: Dictionary["detail"];
};

const UZ_MONTHS = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"];

/** "14-dekabr, 2026" / "14 декабря 2026 г." / "14 December 2026". Browsers have no Uzbek month names, so uz is built here. */
function orderDate(iso: string, lang: Locale) {
  const d = new Date(iso);
  if (lang === "uz") return `${d.getDate()}-${UZ_MONTHS[d.getMonth()]}, ${d.getFullYear()}`;
  return new Intl.DateTimeFormat(lang === "ru" ? "ru-RU" : "en-GB", { day: "numeric", month: "long", year: "numeric" }).format(d);
}

const STATUS_TONE: Record<OrderStatus, string> = {
  new: "bg-mist text-ink",
  confirmed: "bg-mist text-ink",
  ready_for_pickup: "bg-brand/10 text-brand",
  shipped: "bg-brand/10 text-brand",
  completed: "bg-emerald-50 text-emerald-700",
  cancelled: "bg-mist text-ink-soft line-through",
};

/**
 * Profile hub. There are no accounts yet: the name and orders come from the orders placed on this
 * device (looked up by its anonymous id); bag, favourites and pickup store are saved on the device.
 */
export function AccountView({ lang, stores, t, shop, storesT, catalog, detail }: Props) {
  const { ready, bagCount, favorites, pickup } = useShop();
  const pickupStore = stores.find((s) => s.id === pickup) ?? null;
  const count = (n: number) => (ready ? t.count.replace("{n}", String(n)) : "");

  // null while loading.
  const [account, setAccount] = useState<MyAccount | null>(null);
  useEffect(() => {
    // No id (blocked storage) comes back as an empty account from the server.
    let live = true;
    getMyOrders(deviceId() ?? "").then(
      (a) => live && setAccount(a),
      () => live && setAccount({ name: null, orders: [] }),
    );
    return () => {
      live = false;
    };
  }, []);

  const name = account?.name ?? null;
  const initials = name
    ? name
        .split(/\s+/)
        .slice(0, 2)
        .map((w) => w[0]?.toUpperCase())
        .join("")
    : null;

  const rows = [
    { href: `/${lang}/bag`, icon: Handbag, label: shop.bag, value: count(bagCount) },
    { href: `/${lang}/favorites`, icon: Heart, label: shop.favorites, value: count(favorites.length) },
    {
      href: `/${lang}/bag`,
      icon: Storefront,
      label: t.pickup,
      value: ready ? (pickupStore ? storeTitle(pickupStore, lang, storesT) : t.none) : "",
    },
  ];

  return (
    <div className="mx-auto max-w-2xl px-4 pt-8 pb-24 sm:px-6">
      <div className="flex items-center gap-4">
        <span className="title-2 flex size-14 shrink-0 items-center justify-center rounded-full bg-mist text-ink">
          {initials ?? <User className="size-7" />}
        </span>
        <div className="min-w-0">
          {name ? (
            <>
              <p className="caption-3 text-ink-soft">{t.title}</p>
              <h1 className="heading-4 truncate text-ink">{name}</h1>
            </>
          ) : (
            <h1 className="heading-4 text-ink">{t.title}</h1>
          )}
        </div>
      </div>

      <ul className="mt-8 flex flex-col">
        {rows.map(({ href, icon: Icon, label, value }) => (
          <li key={label}>
            <Link
              href={href}
              className="flex items-center gap-4 border-b border-line py-5 transition-opacity duration-300 hover:opacity-70"
            >
              <Icon className="size-6 text-ink" />
              <span className="title-3 flex-1 text-ink">{label}</span>
              <span className="body-6 min-w-8 text-right text-ink-soft">{value}</span>
              <CaretRight className="size-4 text-ink-soft" />
            </Link>
          </li>
        ))}
        <li className="flex items-center gap-4 border-b border-line py-5">
          <GlobeSimple className="size-6 text-ink" />
          <span className="title-3 flex-1 text-ink">{t.language}</span>
          <span className="flex gap-1">
            {locales.map((l) => (
              <Link
                key={l}
                href={`/${l}/account`}
                hrefLang={l}
                aria-current={l === lang ? "page" : undefined}
                className="button-sm rounded-full border border-line px-3 py-1 text-ink-soft transition-colors duration-300 hover:border-ink/40 aria-[current]:border-ink aria-[current]:text-ink"
              >
                {localeLabels[l]}
              </Link>
            ))}
          </span>
        </li>
      </ul>

      <section aria-labelledby="orders-title" className="mt-12">
        <h2 id="orders-title" className="title-1 flex items-center gap-3 text-ink">
          <Package className="size-6" />
          {t.orders}
          {account && account.orders.length > 0 && (
            <span className="body-6 text-ink-soft">{account.orders.length}</span>
          )}
        </h2>

        {account === null ? (
          <div aria-busy className="mt-6 flex flex-col gap-4">
            {[0, 1].map((i) => (
              <div key={i} className="h-36 animate-pulse rounded-3xl bg-mist" />
            ))}
          </div>
        ) : account.orders.length === 0 ? (
          <div className="mt-6 rounded-3xl bg-mist p-6">
            <p className="body-5 text-ink-soft">{t.ordersEmpty}</p>
            <Link
              href={`/${lang}/products`}
              className="button-md mt-5 inline-flex rounded-full bg-ink px-5 py-2.5 text-white transition-opacity duration-300 hover:opacity-85"
            >
              {t.ordersCta}
            </Link>
          </div>
        ) : (
          <ul className="mt-6 flex flex-col gap-4">
            {account.orders.map((o) => (
              <li key={o.number}>
                <OrderCard order={o} lang={lang} t={t} catalog={catalog} detail={detail} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="body-6 mt-10 rounded-2xl bg-mist p-4 text-ink-soft">{t.soon}</p>
    </div>
  );
}

function OrderCard({
  order: o,
  lang,
  t,
  catalog,
  detail,
}: {
  order: MyOrder;
  lang: Locale;
  t: Dictionary["account"];
  catalog: Dictionary["catalog"];
  detail: Dictionary["detail"];
}) {
  const bought = o.items.filter((i) => !i.gift);
  const pieces = bought.reduce((n, i) => n + i.qty, 0);
  const thumbs = bought.slice(0, 4);
  const date = orderDate(o.createdAt, lang);
  const MethodIcon = o.method === "pickup" ? Storefront : Truck;

  return (
    <article className="rounded-3xl border border-line p-5 sm:p-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="title-2 text-ink tabular-nums">{t.orderNo.replace("{n}", String(o.number))}</h3>
          <p className="body-6 mt-1 text-ink-soft">
            <time dateTime={o.createdAt}>{date}</time> · {t.items.replace("{n}", String(pieces))}
          </p>
        </div>
        <span className={`caption-3 rounded-full px-3 py-1 ${STATUS_TONE[o.status] ?? STATUS_TONE.new}`}>
          {t.status[o.status] ?? o.status}
        </span>
      </header>

      <div className="mt-5 flex items-center gap-2">
        {thumbs.map((i, k) => (
          <span key={k} className="relative size-14 shrink-0 overflow-hidden rounded-2xl bg-mist sm:size-16">
            {i.image && <Image src={i.image} alt="" fill sizes="64px" className="object-cover" />}
          </span>
        ))}
        {bought.length > thumbs.length && (
          <span className="caption-3 flex size-14 shrink-0 items-center justify-center rounded-2xl bg-mist text-ink-soft sm:size-16">
            +{bought.length - thumbs.length}
          </span>
        )}
      </div>

      <div className="mt-5 flex flex-wrap items-end justify-between gap-3 border-t border-line pt-4">
        <p className="body-6 flex min-w-0 items-center gap-2 text-ink-soft">
          <MethodIcon className="size-5 shrink-0 text-ink" />
          <span className="truncate">
            {o.method === "pickup" ? t.pickupFrom : t.shipTo}
            {o.place ? `: ${o.place}` : ""}
          </span>
        </p>
        <p className="text-right">
          <span className="caption-3 block text-ink-soft">
            {t.total} · {o.paid ? t.paid : t.unpaid}
          </span>
          <span className="title-2 text-ink tabular-nums">{formatPrice(o.total, catalog)}</span>
          {o.method === "ship" && o.delivery === null && (
            <span className="caption-3 block text-ink-soft">+ {t.deliveryLater}</span>
          )}
        </p>
      </div>

      <details className="group mt-4">
        <summary className="button-sm inline-flex cursor-pointer list-none items-center gap-1.5 text-ink transition-opacity duration-300 hover:opacity-70 [&::-webkit-details-marker]:hidden">
          {t.details}
          <CaretDown className="size-4 transition-transform duration-300 group-open:rotate-180" />
        </summary>
        <ul className="mt-3 flex flex-col">
          {o.items.map((i, k) => (
            <li key={k} className="flex items-start gap-3 border-t border-line py-3 first:border-t-0">
              <div className="min-w-0 flex-1">
                {i.gift ? (
                  <p className="body-5 flex items-center gap-1.5 text-ink">
                    <Gift className="size-4 shrink-0 text-brand" />
                    {i.name}
                    <span className="caption-3 text-brand">{t.gift}</span>
                  </p>
                ) : (
                  <Link
                    href={`/${lang}/products/${i.slug}`}
                    className="body-5 text-ink transition-opacity duration-300 hover:opacity-70"
                  >
                    {i.name}
                  </Link>
                )}
                {(i.variant || i.color) && (
                  <p className="caption-3 mt-0.5 text-ink-soft">
                    {[
                      i.variant ? `${detail.variantTypes[i.variant.type] ?? ""} ${sizeLabel(i.variant, detail)}`.trim() : null,
                      i.color ? catalog.colors[i.color as keyof typeof catalog.colors] ?? i.color : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                )}
              </div>
              <span className="body-6 shrink-0 text-ink-soft tabular-nums">× {i.qty}</span>
              <span className="body-6 w-28 shrink-0 text-right text-ink tabular-nums">
                {i.gift ? t.gift : formatPrice(i.total, catalog)}
              </span>
            </li>
          ))}
        </ul>
      </details>
    </article>
  );
}
