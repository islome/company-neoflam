"use client";

import Link from "next/link";
import { CaretRight, GlobeSimple, Handbag, Storefront } from "@phosphor-icons/react";
import { locales, localeLabels, type Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/uz";
import type { Store } from "@/config/site";
import { useShop } from "@/lib/shop-store";
import { storeTitle } from "@/components/stores/store-locator";

type Props = {
  lang: Locale;
  stores: Store[];
  t: Dictionary["account"];
  shop: Dictionary["shop"];
  storesT: Dictionary["stores"];
};

/** Settings tab: what is kept on this device (bag, pickup store) and the site language. */
export function SettingsView({ lang, stores, t, shop, storesT }: Props) {
  const { ready, bagCount, pickup } = useShop();
  const pickupStore = stores.find((s) => s.id === pickup) ?? null;

  const rows = [
    { href: `/${lang}/bag`, icon: Handbag, label: shop.bag, value: ready ? t.count.replace("{n}", String(bagCount)) : "" },
    {
      href: `/${lang}/bag`,
      icon: Storefront,
      label: t.pickup,
      value: ready ? (pickupStore ? storeTitle(pickupStore, lang, storesT) : t.none) : "",
    },
  ];

  return (
    <div className="mx-auto max-w-3xl px-4 pt-12 pb-24 sm:px-6 md:pt-16">
      <h1 className="heading-4 text-ink">{t.tabs.settings}</h1>
      <ul className="mt-6 flex flex-col">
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
                href={`/${l}/account/settings`}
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
      <p className="body-6 mt-8 rounded-2xl bg-mist p-4 text-ink-soft">{t.soon}</p>
    </div>
  );
}
