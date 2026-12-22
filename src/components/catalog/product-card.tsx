"use client";

import { ProductImage } from "@/components/ui/product-image";
import Link from "next/link";
import { useState } from "react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/uz";
import type { Product } from "@/data/catalog";
import { OfferBadge, OfferPrice } from "@/components/offers/offer-bits";
import { Swatch } from "./swatch";

type T = Dictionary["catalog"];

/** Up to 10 thumbnails under a card's photo; about 7 fit across, the rest scroll sideways. */
const MAX_THUMBS = 10;

/**
 * A mouse wheel only scrolls up and down: over the thumbnail strip it scrolls the strip sideways
 * instead, until the strip reaches its end and the page takes over again.
 */
function wheelScrollsSideways(el: HTMLUListElement | null) {
  if (!el) return;
  const onWheel = (e: WheelEvent) => {
    if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return; // trackpad sideways swipe: native scroll
    const max = el.scrollWidth - el.clientWidth;
    if (max <= 0) return;
    const atEnd = e.deltaY > 0 ? el.scrollLeft >= max - 1 : el.scrollLeft <= 0;
    if (atEnd) return;
    e.preventDefault();
    el.scrollLeft += e.deltaY;
  };
  el.addEventListener("wheel", onWheel, { passive: false });
  return () => el.removeEventListener("wheel", onWheel);
}

export function ProductCard({
  product,
  t,
  lang,
  preload,
  eager,
  frozen = true,
}: {
  product: Product;
  t: T;
  lang: Locale;
  /** Server-rendered grids: the photo is fetched from the page head (first row of a catalog). */
  preload?: boolean;
  /** Grids drawn in the browser (favourites): the photo loads right away instead of lazily (first row). */
  eager?: boolean;
  /** Winter ice over the photo that melts on hover. Off in the catalog, where people compare many products. */
  frozen?: boolean;
}) {
  const colorLabel =
    product.colors.length === 1 ? t.colorOne : t.colorMany.replace("{n}", String(product.colors.length));
  // Nike style thumbnails under the photo: hovering one shows it in the main image, and it stays
  // there after the pointer leaves (no snapping back to the first photo), so the card doesn't flicker.
  const photos = [product.image, ...(product.gallery ?? [])]
    .filter((src, i, all) => src && all.indexOf(src) === i)
    .slice(0, MAX_THUMBS);
  const [shown, setShown] = useState(0);
  const preview = shown > 0 ? photos[shown] : null;

  return (
    <article>
      <Link href={`/${lang}/products/${product.slug}`} prefetch className="block">
        {/* Silver product backdrop (#ebebeb, also used in the product gallery): white photo backgrounds blend into it. */}
        <div className="relative isolate aspect-square overflow-hidden bg-[#ebebeb]">
          {/* Swap with `visibility`, not opacity: opacity < 1 would cut the photo off from the multiply blend. */}
          <span className={preview ? "invisible absolute inset-0" : "absolute inset-0"}>
            <ProductImage
              src={product.image}
              alt={product.name}
              fill
              preload={preload}
              loading={eager && !preload ? "eager" : undefined}
              sizes="(min-width: 1024px) 30vw, 50vw"
              className="object-cover mix-blend-multiply"
            />
          </span>
          {preview && (
            <span aria-hidden className="absolute inset-0">
              <ProductImage
                key={preview}
                src={preview}
                alt=""
                fill
                sizes="(min-width: 1024px) 30vw, 50vw"
                className="object-cover mix-blend-multiply"
              />
            </span>
          )}
          {/* Winter only: ice over the photo that melts on hover (globals.css). */}
          {frozen && <span aria-hidden className="nf-frost" />}
          <OfferBadge product={product} t={t} lang={lang} />
          {product.inStock === false && (
            <span className="caption-3 absolute right-3 bottom-3 rounded-full bg-ink/80 px-2.5 py-1 text-white">{t.soldOut}</span>
          )}
        </div>
        {/* Only where a mouse can hover; on phones the card keeps its main photo. */}
        {photos.length > 1 && (
          <ul
            ref={wheelScrollsSideways}
            aria-hidden
            className="mt-2 hidden snap-x gap-1 overflow-x-auto overscroll-x-contain [scrollbar-width:none] [@media(hover:hover)]:flex [&::-webkit-scrollbar]:hidden"
          >
            {photos.map((src, i) => (
              <li
                key={src}
                onMouseEnter={() => setShown(i)}
                className={`relative aspect-square w-[calc((100%-1.625rem)/7.5)] shrink-0 snap-start overflow-hidden bg-[#ebebeb] after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:transition-colors after:duration-300 ${
                  i === shown ? "after:bg-ink" : "after:bg-transparent"
                }`}
              >
                {/* Quality 75: tiny thumbnails don't need more, and their own file keeps them apart from the main photo
                    (Next's above-the-fold check tells images apart by file, so a lazy thumbnail would mask an eager photo). */}
                <ProductImage src={src} alt="" fill sizes="48px" quality={75} className="object-cover mix-blend-multiply" />
              </li>
            ))}
          </ul>
        )}
        <div className="flex flex-col gap-1 pt-3">
          <h3 className="title-3 text-ink">{product.name}</h3>
          <p className="body-6 text-ink-soft">{t.categories[product.category]}</p>
          {product.colors.length > 0 && (
            <p className="body-6 flex items-center gap-2 text-ink-soft">
              <span className="flex -space-x-1" aria-hidden>
                {product.colors.map((c) => (
                  <Swatch key={c} color={c} className="size-3 ring-2 ring-white" />
                ))}
              </span>
              {colorLabel}
            </p>
          )}
          <p className="title-3 mt-1 text-ink">
            <OfferPrice product={product} t={t} />
          </p>
        </div>
      </Link>
    </article>
  );
}
