"use client";

import Link from "next/link";
import { useState } from "react";
import { PlusCircle, User } from "@phosphor-icons/react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/uz";
import { useShop } from "@/lib/shop-store";
import { countLabel } from "@/lib/catalog/collection-label";
import { ProductImage } from "@/components/ui/product-image";
import { monthLabel, useMyAccount } from "./use-my-account";

/** A collection, for a kitchen tile. */
export type KitchenCollection = { slug: string; name: string; image: string | null; count: number };
/** Every product, small: enough to find its collection, or to show it as its own tile. */
export type KitchenProduct = { slug: string; name: string; image: string; collection: string | null };

type Filter = "all" | "owned" | "saved";
type Tile = {
  key: string;
  href: string;
  name: string;
  image: string | null;
  sub: string | null;
  badge: "owned" | "saved" | "suggested";
};

/** Tiles shown before "Show all": the add tile plus three. */
const FIRST = 3;

type Props = {
  lang: Locale;
  t: Dictionary["account"];
  collectionsT: Dictionary["collections"];
  collections: KitchenCollection[];
  products: KitchenProduct[];
};

/**
 * Profile tab: the customer's name (from their orders) and "My kitchen", big tiles of the collections
 * they bought or saved. Products outside a collection get a tile of their own. With nothing bought or
 * saved yet, the most popular collections are suggested instead.
 */
export function ProfileView({ lang, t, collectionsT, collections, products }: Props) {
  const account = useMyAccount();
  const { ready, favorites } = useShop();
  const [filter, setFilter] = useState<Filter>("all");
  const [expanded, setExpanded] = useState(false);

  const name = account?.name ?? null;
  const initials = name
    ? name
        .split(/\s+/)
        .slice(0, 2)
        .map((w) => w[0]?.toUpperCase())
        .join("")
    : null;

  // Kitchen: what this device bought (from its orders) and saved (favourites), grouped by collection.
  const bySlug = new Map(products.map((p) => [p.slug, p]));
  const collectionBySlug = new Map(collections.map((c) => [c.slug, c]));
  const owned = new Set(account?.orders.flatMap((o) => o.items.filter((i) => !i.gift).map((i) => i.slug)) ?? []);
  const saved = new Set(ready ? favorites : []);

  const tiles = new Map<string, Tile>();
  const add = (slug: string, badge: "owned" | "saved") => {
    const p = bySlug.get(slug);
    if (!p) return;
    const c = p.collection ? collectionBySlug.get(p.collection) : undefined;
    const key = c ? `c:${c.slug}` : `p:${p.slug}`;
    if (tiles.has(key)) return; // owned is added first, so it wins over saved
    tiles.set(
      key,
      c
        ? {
            key,
            href: `/${lang}/collections/${c.slug}`,
            name: c.name,
            image: c.image,
            sub: countLabel(c.count, collectionsT),
            badge,
          }
        : { key, href: `/${lang}/products/${p.slug}`, name: p.name, image: p.image, sub: null, badge },
    );
  };
  owned.forEach((s) => add(s, "owned"));
  saved.forEach((s) => add(s, "saved"));

  const mine = [...tiles.values()];
  const counts = { all: mine.length, owned: mine.filter((x) => x.badge === "owned").length, saved: mine.filter((x) => x.badge === "saved").length };
  const loading = account === null || !ready;
  const empty = !loading && mine.length === 0;

  const suggested: Tile[] = collections.slice(0, FIRST).map((c) => ({
    key: `c:${c.slug}`,
    href: `/${lang}/collections/${c.slug}`,
    name: c.name,
    image: c.image,
    sub: countLabel(c.count, collectionsT),
    badge: "suggested",
  }));
  const shown = empty ? suggested : mine.filter((x) => filter === "all" || x.badge === filter);
  const visible = expanded ? shown : shown.slice(0, FIRST);

  return (
    <div className="mx-auto max-w-6xl px-4 pt-12 pb-24 sm:px-6 md:pt-16">
      {/* Header */}
      <div className="flex items-center gap-5 sm:gap-6">
        <span className="heading-5 flex size-20 shrink-0 items-center justify-center rounded-full bg-mist text-ink sm:size-24">
          {initials ?? <User className="size-9" />}
        </span>
        <div className="min-w-0">
          {account === null ? (
            <>
              <div className="h-8 w-56 animate-pulse rounded-lg bg-mist" />
              <div className="mt-3 h-4 w-40 animate-pulse rounded bg-mist" />
            </>
          ) : (
            <>
              <h1 className="heading-4 sm:heading-3 truncate text-ink">{name ?? t.title}</h1>
              <p className="body-5 mt-1.5 text-ink-soft">
                {account.since ? t.since.replace("{date}", monthLabel(account.since, lang)) : t.guest}
              </p>
            </>
          )}
        </div>
      </div>

      {/* My kitchen */}
      <section aria-labelledby="kitchen-title" className="mt-16 md:mt-20">
        <h2 id="kitchen-title" className="heading-5 sm:heading-4 text-ink">
          {t.kitchen}
        </h2>

        {!empty && (
          <div role="group" aria-label={t.kitchen} className="mt-6 flex gap-6 overflow-x-auto border-b border-line [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {(["all", "owned", "saved"] as const).map((f) => (
              <button
                key={f}
                type="button"
                aria-pressed={filter === f}
                disabled={!loading && f !== "all" && counts[f] === 0}
                onClick={() => {
                  setFilter(f);
                  setExpanded(false);
                }}
                className="title-3 relative shrink-0 py-3 text-ink-soft transition-colors duration-300 hover:text-ink disabled:pointer-events-none disabled:opacity-40 aria-pressed:text-ink"
              >
                {t.kitchenFilters[f]}
                {!loading && counts[f] > 0 && <span className="body-6 ml-1.5 text-ink-soft">{counts[f]}</span>}
                <span
                  aria-hidden
                  className={`absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-ink transition-opacity duration-300 ${
                    filter === f ? "opacity-100" : "opacity-0"
                  }`}
                />
              </button>
            ))}
          </div>
        )}

        <p className="body-5 mt-5 max-w-2xl text-ink-soft">{empty ? t.kitchenEmpty : t.kitchenNote}</p>

        <ul className="mt-8 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <li>
            <Link
              href={`/${lang}#collections`}
              className="group flex aspect-square flex-col items-center justify-center gap-3 rounded-3xl bg-mist text-ink transition-colors duration-300 hover:bg-line/60"
            >
              <PlusCircle className="size-8 transition-transform duration-500 group-hover:scale-110" />
              <span className="title-3 px-4 text-center">{t.kitchenAdd}</span>
            </Link>
          </li>
          {loading
            ? Array.from({ length: FIRST }, (_, i) => (
                <li key={i} className="aspect-square animate-pulse rounded-3xl bg-mist" />
              ))
            : visible.map((tile) => (
                <li key={tile.key}>
                  <KitchenTile tile={tile} t={t} />
                </li>
              ))}
        </ul>

        {!loading && shown.length > FIRST && (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="button-md mt-8 rounded-full border border-line px-5 py-2.5 text-ink transition-colors duration-300 hover:border-ink/40"
          >
            {expanded ? t.showLess : t.showAll}
          </button>
        )}
      </section>
    </div>
  );
}

function KitchenTile({ tile, t }: { tile: Tile; t: Dictionary["account"] }) {
  const badge = { owned: t.kitchenOwned, saved: t.kitchenSaved, suggested: t.kitchenSuggested }[tile.badge];
  return (
    <Link href={tile.href} className="group relative block aspect-square overflow-hidden rounded-3xl bg-white ring-1 ring-line ring-inset">
      {tile.image && (
        <ProductImage
          src={tile.image}
          alt=""
          fill
          sizes="(min-width: 1024px) 280px, 50vw"
          className="object-cover transition-transform duration-700 ease-out group-hover:scale-105"
        />
      )}
      <span aria-hidden className="absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-white via-white/80 to-transparent" />
      <span
        className={`caption-3 absolute top-3 left-3 rounded-full px-2.5 py-1 sm:top-4 sm:left-4 ${
          tile.badge === "owned" ? "bg-ink text-white" : "bg-white text-ink"
        }`}
      >
        {badge}
      </span>
      <span className="absolute inset-x-4 bottom-4 sm:inset-x-5 sm:bottom-5">
        <span className="title-2 block truncate text-ink">{tile.name}</span>
        {tile.sub && <span className="body-6 block text-ink-soft">{tile.sub}</span>}
      </span>
    </Link>
  );
}
