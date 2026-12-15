import Link from "next/link";
import { CaretRight, Gift } from "@phosphor-icons/react/dist/ssr";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/uz";
import type { Product } from "@/data/catalog";
import { formatPrice } from "@/lib/catalog/format-price";
import { ProductImage } from "@/components/ui/product-image";
import { OfferPrice } from "@/components/offers/offer-bits";
import { AddPieceButton } from "./add-piece-button";

type T = Dictionary["detail"]["set"];

/** Sets that contain `product` (a set lists its pieces in `setItems`), each with its pieces in the set's order. */
export function setsContaining(product: Product, products: Product[]) {
  return products
    .filter((set) => set.slug !== product.slug && set.setItems?.includes(product.slug))
    .map((set) => ({ set, pieces: setPieces(set, products) }));
}

/** A set's pieces, in the set's order (pieces no longer in the shop are left out). */
export function setPieces(set: Product, products: Product[]) {
  const bySlug = new Map(products.map((p) => [p.slug, p]));
  return (set.setItems ?? []).map((slug) => bySlug.get(slug)).filter((p): p is Product => !!p);
}

/**
 * What the pieces cost bought one by one, and how much the set saves against that. Null unless every piece is in
 * the shop with a price, so a missing piece never shows a wrong saving.
 */
function setSaving(set: Product, pieces: Product[]) {
  const complete = pieces.length === (set.setItems?.length ?? 0) && pieces.every((p) => p.price !== null);
  if (!complete || set.price === null) return null;
  const separately = pieces.reduce((sum, p) => sum + (p.price ?? 0), 0);
  return separately > set.price ? { separately, saving: separately - set.price } : null;
}

/**
 * On a piece's page: "this is also part of a set". Shows the set with its price, how much it saves against
 * buying the pieces separately, its gift, and every piece as a small photo (this one marked), so the customer
 * can weigh the set against buying just this piece.
 */
export function SetCard({
  product,
  set,
  pieces,
  t,
  catalog,
  lang,
}: {
  product: Product;
  set: Product;
  pieces: Product[];
  t: T;
  catalog: Dictionary["catalog"];
  lang: Locale;
}) {
  const href = `/${lang}/products/${set.slug}`;
  const saved = setSaving(set, pieces);
  const gift = set.offer?.kind === "gift" ? set.offer.gift : null;

  return (
    <aside aria-label={`${t.label}: ${set.name}`} className="mt-6 rounded-2xl border border-line p-4">
      <p className="caption-3 text-ink-soft">{t.label}</p>

      <Link href={href} className="group mt-3 flex items-center gap-4 rounded-xl">
        <span className="relative isolate aspect-square w-20 shrink-0 overflow-hidden rounded-xl bg-[#ebebeb]">
          <ProductImage src={set.image} alt="" fill sizes="80px" className="object-cover mix-blend-multiply" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="title-4 block text-ink group-hover:underline group-hover:underline-offset-4">{set.name}</span>
          <span className="body-6 mt-0.5 block text-ink">
            {t.pieces.replace("{n}", String(set.setItems?.length ?? pieces.length))}
            {set.price !== null && (
              <>
                {" · "}
                <span className="whitespace-nowrap">{formatPrice(set.price, catalog)}</span>
              </>
            )}
          </span>
          {saved && (
            <>
              <span className="caption-5 mt-1 block text-ink-soft">
                {t.separately} <s className="whitespace-nowrap">{formatPrice(saved.separately, catalog)}</s>
              </span>
              <span className="caption-1 block whitespace-nowrap text-brand">
                {t.save.replace("{amount}", formatPrice(saved.saving, catalog))}
              </span>
            </>
          )}
          {gift && (
            <span className="caption-5 mt-1 flex items-center gap-1 text-ink-soft">
              <Gift weight="fill" className="size-3.5 shrink-0 text-brand" aria-hidden />
              {t.gift.replace("{gift}", gift.name[lang])}
            </span>
          )}
        </span>
        <CaretRight weight="bold" className="size-4 shrink-0 text-ink-soft transition-transform duration-300 group-hover:translate-x-0.5" aria-hidden />
        <span className="sr-only">{t.cta}</span>
      </Link>

      {pieces.length > 1 && (
        // Up to six pieces share one row and shrink on narrow phones; bigger sets wrap.
        <ul
          aria-label={t.inSet}
          className="mt-4 grid gap-2 border-t border-line pt-4"
          style={{ gridTemplateColumns: `repeat(${Math.min(pieces.length, 6)}, minmax(0, 48px))` }}
        >
          {pieces.map((piece) => {
            const current = piece.slug === product.slug;
            return (
              <li key={piece.slug}>
                <Link
                  href={`/${lang}/products/${piece.slug}`}
                  aria-current={current ? "page" : undefined}
                  aria-label={current ? `${piece.name} (${t.current})` : piece.name}
                  title={piece.name}
                  className={`relative isolate block aspect-square w-full overflow-hidden rounded-lg bg-[#ebebeb] transition-opacity duration-300 ${
                    current ? "" : "opacity-80 hover:opacity-100"
                  }`}
                >
                  <ProductImage src={piece.image} alt="" fill sizes="48px" className="object-cover mix-blend-multiply" />
                  <span
                    aria-hidden
                    className={`pointer-events-none absolute inset-0 rounded-lg border-2 ${current ? "border-ink" : "border-transparent"}`}
                  />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </aside>
  );
}

/**
 * On a set's page: every piece in the set, each with its price and its own "add to bag" (or "choose" when the
 * piece has sizes or colours to pick), for customers who want only some of them. Above the list, what the pieces
 * cost separately against the set.
 */
export function SetPieces({
  set,
  pieces,
  t,
  catalog,
  lang,
}: {
  set: Product;
  pieces: Product[];
  t: T;
  catalog: Dictionary["catalog"];
  lang: Locale;
}) {
  if (!pieces.length) return null;
  const saved = setSaving(set, pieces);

  return (
    <section aria-labelledby="set-pieces-title" className="mt-6 rounded-2xl border border-line p-4">
      <h2 id="set-pieces-title" className="caption-3 text-ink-soft">
        {t.inSet} · {t.pieces.replace("{n}", String(set.setItems?.length ?? pieces.length))}
      </h2>
      <p className="body-6 mt-1 text-ink-soft">
        {t.buySeparately}
        {saved && (
          <>
            {" "}
            {t.separatelyTotal.replace("{amount}", formatPrice(saved.separately, catalog))} {t.withSet}{" "}
            <span className="whitespace-nowrap text-brand">{t.save.replace("{amount}", formatPrice(saved.saving, catalog))}</span>.
          </>
        )}
      </p>

      <ul className="mt-3 divide-y divide-line">
        {pieces.map((piece) => {
          const choose = (piece.variants?.length ?? 0) > 0 || piece.colors.length > 1;
          return (
            <li key={piece.slug} className="flex items-center gap-3 py-2.5">
              <Link href={`/${lang}/products/${piece.slug}`} className="group flex min-w-0 flex-1 items-center gap-3">
                <span className="relative isolate size-14 shrink-0 overflow-hidden rounded-lg bg-[#ebebeb]">
                  <ProductImage src={piece.image} alt="" fill sizes="56px" className="object-cover mix-blend-multiply" />
                </span>
                <span className="min-w-0">
                  <span className="body-5 line-clamp-2 text-ink group-hover:underline group-hover:underline-offset-4">
                    {piece.name}
                  </span>
                  <span className="body-6 block text-ink-soft">
                    <OfferPrice product={piece} t={catalog} />
                  </span>
                </span>
              </Link>
              {piece.price === null ? null : choose ? (
                <Link
                  href={`/${lang}/products/${piece.slug}#buy`}
                  aria-label={`${t.choose}: ${piece.name}`}
                  className="caption-1 shrink-0 rounded-full border border-ink/15 px-3 py-1.5 text-ink transition-colors duration-300 hover:border-ink"
                >
                  {t.choose}
                </Link>
              ) : (
                <AddPieceButton
                  slug={piece.slug}
                  name={piece.name}
                  image={piece.image}
                  subtitle={catalog.categories[piece.category]}
                  label={t.add}
                  ariaLabel={`${t.add}: ${piece.name}`}
                />
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
