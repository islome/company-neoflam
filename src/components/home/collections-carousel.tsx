"use client";

import Link from "next/link";
import { ArrowRight } from "@phosphor-icons/react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/uz";
import type { CollectionSummary } from "@/lib/catalog/collections";
import { formatPrice } from "@/lib/catalog/format-price";
import { countLabel } from "@/lib/catalog/collection-label";
import { ProductImage } from "@/components/ui/product-image";
import { Reveal } from "@/components/ui/reveal";
import { TitleSnow } from "@/components/layout/title-snow";
import { CarouselArrows } from "@/components/ui/carousel-arrows";
import { useLoopCarousel } from "@/components/ui/use-loop-carousel";

type T = Dictionary["collections"];

/**
 * Collection carousel: three big cards in a row, each a small photo collage of the collection's products.
 * The home page uses the defaults; a collection page reuses it for "Other collections" inside its own
 * container (`contained={false}`) with just a title.
 */
export function CollectionsCarousel({
  collections,
  t,
  catalogT,
  lang,
  id = "collections",
  heading,
  contained = true,
  autoplay = true,
}: {
  collections: CollectionSummary[];
  t: T;
  catalogT: Dictionary["catalog"];
  lang: Locale;
  id?: string;
  /** Replaces the home page eyebrow, title and subtitle with a single smaller title. */
  heading?: string;
  contained?: boolean;
  /** Off: the cards stay put until the visitor swipes or uses the arrows. */
  autoplay?: boolean;
}) {
  const carousel = useLoopCarousel({ count: collections.length, loop: collections.length > 3, autoplay });
  const titleId = `${id}-title`;

  return (
    <section id={id} aria-labelledby={titleId} aria-roledescription="carousel" className={contained ? "py-24" : ""}>
      <div className={contained ? "mx-auto max-w-6xl px-4 sm:px-6" : ""}>
        <Reveal className="flex flex-wrap items-end justify-between gap-6">
          {heading ? (
            <h2 id={titleId} className="heading-4 text-ink">
              {heading}
            </h2>
          ) : (
            <div className="max-w-[560px]">
              <p className="caption-3 text-brand">{t.eyebrow}</p>
              <h2 id={titleId} className="heading-3 md:heading-2 relative mt-4 text-ink">
                {t.title}
                <TitleSnow />
              </h2>
              <p className="body-3 mt-6 text-ink/80">{t.subtitle}</p>
            </div>
          )}
          {collections.length > 3 && (
            <CarouselArrows onPrev={carousel.prev} onNext={carousel.next} prevLabel={t.prev} nextLabel={t.next} />
          )}
        </Reveal>

        <Reveal delay={0.08} className={heading ? "mt-8" : "mt-12"}>
          <ul
            {...carousel.trackProps}
            aria-label={heading ?? t.title}
            className="flex snap-x snap-mandatory gap-6 overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {Array.from({ length: carousel.copies }, (_, copy) =>
              collections.map((c) => {
                const clone = carousel.isClone(copy);
                return (
                  <li
                    key={`${copy}-${c.slug}`}
                    inert={clone}
                    aria-hidden={clone || undefined}
                    className="w-[80%] shrink-0 snap-start sm:w-[calc((100%-24px)/2)] lg:w-[calc((100%-48px)/3)]"
                  >
                    <CollectionCard collection={c} t={t} catalogT={catalogT} lang={lang} />
                  </li>
                );
              }),
            )}
          </ul>
        </Reveal>
      </div>
    </section>
  );
}

function CollectionCard({
  collection: c,
  t,
  catalogT,
  lang,
}: {
  collection: CollectionSummary;
  t: T;
  catalogT: Dictionary["catalog"];
  lang: Locale;
}) {
  const href = `/${lang}/collections/${c.slug}`;
  const [main, ...rest] = c.images;
  const collage = rest.length >= 2;

  return (
    <article className="group">
      {/* The photos repeat the link below for pointer users; screen readers and keyboards use the button. */}
      <Link href={href} tabIndex={-1} aria-hidden className="block overflow-hidden rounded-3xl">
        {/* One grid for both layouts, so every photo is a sized cell (a lone photo fills the whole card). */}
        <div className={`grid aspect-[4/5] ${collage ? "grid-cols-2 grid-rows-[2fr_1fr] gap-1" : ""}`}>
          <Photo src={main} className={collage ? "col-span-2" : ""} />
          {collage && rest.slice(0, 2).map((src) => <Photo key={src} src={src} />)}
        </div>
      </Link>
      <h3 className="heading-4 mt-6 text-ink">{c.name}</h3>
      <p className="body-6 mt-1 text-ink-soft">
        {countLabel(c.count, t)}
        {c.fromPrice !== null && <> · {t.from.replace("{price}", formatPrice(c.fromPrice, catalogT))}</>}
      </p>
      <Link
        href={href}
        aria-label={`${t.explore}: ${c.name}`}
        className="button-sm mt-4 inline-flex items-center gap-2 rounded-full border border-ink/15 px-4 py-2 text-ink transition-[background-color,border-color,color,transform] duration-300 hover:border-brand hover:bg-brand hover:text-white active:scale-[0.98]"
      >
        {t.explore}
        <ArrowRight weight="bold" className="size-4" />
      </Link>
    </article>
  );
}

/** One product photo on the silver backdrop used across the shop (white photo backgrounds blend into it). */
function Photo({ src, className = "" }: { src?: string; className?: string }) {
  return (
    <div className={`relative isolate overflow-hidden bg-[#ebebeb] ${className}`}>
      {src && (
        <ProductImage
          src={src}
          alt=""
          fill
          sizes="(min-width: 1024px) 368px, (min-width: 640px) 50vw, 80vw"
          className="object-cover mix-blend-multiply transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
        />
      )}
    </div>
  );
}
