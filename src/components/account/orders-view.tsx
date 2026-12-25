"use client";

import Link from "next/link";
import Image from "next/image";
import { CaretDown, Gift, Storefront, Truck } from "@phosphor-icons/react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/uz";
import { formatPrice } from "@/lib/catalog/format-price";
import { productSlug } from "@/lib/catalog/lid";
import { sizeLabel } from "@/lib/catalog/variant-label";
import type { MyOrder, OrderStatus } from "@/app/[lang]/account/actions";
import { dayLabel, useMyAccount } from "./use-my-account";
import { PayOnline } from "./pay-online";

type Props = {
  lang: Locale;
  t: Dictionary["account"];
  catalog: Dictionary["catalog"];
  detail: Dictionary["detail"];
};

const STATUS_TONE: Record<OrderStatus, string> = {
  awaiting_payment: "bg-[#fff3d6] text-[#7a5300]",
  new: "bg-mist text-ink",
  confirmed: "bg-mist text-ink",
  ready_for_pickup: "bg-brand/10 text-brand",
  shipped: "bg-brand/10 text-brand",
  completed: "bg-emerald-50 text-emerald-700",
  cancelled: "bg-mist text-ink-soft line-through",
};

/** Orders tab: every order placed from this device, newest first. */
export function OrdersView({ lang, t, catalog, detail }: Props) {
  const account = useMyAccount();

  return (
    <div className="mx-auto max-w-3xl px-4 pt-12 pb-24 sm:px-6 md:pt-16">
      <h1 className="heading-4 flex items-baseline gap-3 text-ink">
        {t.orders}
        {account && account.orders.length > 0 && <span className="body-5 text-ink-soft">{account.orders.length}</span>}
      </h1>

      {account === null ? (
        <div aria-busy className="mt-8 flex flex-col gap-4">
          {[0, 1].map((i) => (
            <div key={i} className="h-44 animate-pulse rounded-3xl bg-mist" />
          ))}
        </div>
      ) : account.orders.length === 0 ? (
        <div className="mt-8 rounded-3xl bg-mist p-6">
          <p className="body-5 text-ink-soft">{t.ordersEmpty}</p>
          <Link
            href={`/${lang}/products`}
            className="button-md mt-5 inline-flex rounded-full bg-ink px-5 py-2.5 text-white transition-opacity duration-300 hover:opacity-85"
          >
            {t.ordersCta}
          </Link>
        </div>
      ) : (
        <ul className="mt-8 flex flex-col gap-4">
          {account.orders.map((o) => (
            <li key={o.number}>
              <OrderCard order={o} lang={lang} t={t} catalog={catalog} detail={detail} />
            </li>
          ))}
        </ul>
      )}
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
  const date = dayLabel(o.createdAt, lang);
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
      {o.payOnline && <PayOnline number={o.number} method={o.payOnline} lang={lang} t={t} />}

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
                    href={`/${lang}/products/${productSlug(i.slug)}`}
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
