import Link from "next/link";
import { CaretRight, Gift, Tag } from "@phosphor-icons/react/dist/ssr";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/uz";
import type { Offer, Product } from "@/data/catalog";
import { formatPrice } from "@/lib/catalog/format-price";
import { ProductImage } from "@/components/ui/product-image";

type T = Dictionary["catalog"];

/** "31-dekabrgacha", "до 31 декабря", "until December 31", in Tashkent time. Same on server and browser. */
export function offerUntil(endsAt: string | null, t: T, lang: Locale): string | null {
  if (!endsAt) return null;
  // Tashkent is UTC+5 all year (no daylight saving).
  const d = new Date(Date.parse(endsAt) + 5 * 3600_000 - 1);
  const day = d.getUTCDate();
  const month = t.offer.months[d.getUTCMonth()];
  const date = lang === "uz" ? `${day}-${month}` : lang === "ru" ? `${day} ${month}` : `${month} ${day}`;
  return t.offer.until.replace("{date}", date);
}

/**
 * Corner badge on a product card photo: the offer's own round sticker (e.g. "1+1") in the top-right corner
 * when it has one, otherwise a "Sovg‘a bilan" or "−15%" pill in the top-left.
 */
export function OfferBadge({ product, t, lang }: { product: Product; t: T; lang: Locale }) {
  const offer = product.offer;
  if (!offer) return null;
  if (offer.badgeImage) {
    return (
      <span className="pointer-events-none absolute top-2 right-2 z-10 size-12 drop-shadow-[0_3px_8px_rgba(0,0,0,0.18)] sm:top-3 sm:right-3 sm:size-14 lg:size-16">
        <ProductImage src={offer.badgeImage} alt={offer.title[lang]} fill sizes="64px" className="object-contain" />
      </span>
    );
  }
  const off =
    offer.kind === "gift"
      ? null
      : product.listPrice && product.price !== null
        ? `−${Math.round((1 - product.price / product.listPrice) * 100)}%`
        : null;
  if (offer.kind !== "gift" && !off) return null;
  return (
    <span className="caption-1 absolute top-3 left-3 z-10 inline-flex items-center gap-1 rounded-full bg-brand px-2.5 py-1 text-white">
      {offer.kind === "gift" ? (
        <>
          <Gift weight="fill" className="size-3.5" aria-hidden />
          {t.offer.giftBadge}
        </>
      ) : (
        <>
          <span className="sr-only">{t.offer.sale}: </span>
          {off}
        </>
      )}
    </span>
  );
}

/** The price, with the price before a running discount struck through next to it. */
export function OfferPrice({ product, t, qty = 1 }: { product: Product; t: T; qty?: number }) {
  if (product.price === null) return <span className="caption-1 text-ink-soft">{t.priceSoon}</span>;
  if (!product.listPrice) return <>{formatPrice(product.price * qty, t)}</>;
  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-2">
      <span className="text-brand">{formatPrice(product.price * qty, t)}</span>
      <s className="body-6 text-ink-soft decoration-1">
        <span className="sr-only">{t.offer.was}: </span>
        {formatPrice(product.listPrice * qty, t)}
      </s>
    </span>
  );
}

/** Product page card under the price: the free gift, or the discount and what it saves. */
export function OfferCard({ product, t, lang }: { product: Product; t: T; lang: Locale }) {
  const offer = product.offer;
  if (!offer) return null;
  const until = offerUntil(offer.endsAt, t, lang);

  if (offer.kind === "gift" && offer.gift) {
    return <GiftCard gift={offer.gift} until={until} t={t} lang={lang} className="mt-5" />;
  }

  if (!product.listPrice || product.price === null) return null;
  return (
    <aside className="mt-5 flex items-start gap-3 rounded-2xl border border-line bg-[#fbf6ee] p-4">
      <Tag weight="fill" className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden />
      <div>
        <p className="title-4 text-ink">{offer.title[lang]}</p>
        <p className="body-6 mt-0.5 text-ink-soft">
          {t.offer.save.replace("{amount}", formatPrice(product.listPrice - product.price, t))}
          {until && ` · ${until}`}
        </p>
      </div>
    </aside>
  );
}

/**
 * The free gift as a card: photo, "Sovg‘a", its name. When the gift is a catalog product the whole card links
 * to its page, so the customer can see it on its own.
 */
export function GiftCard({
  gift,
  until,
  t,
  lang,
  className = "",
}: {
  gift: NonNullable<Offer["gift"]>;
  until: string | null;
  t: T;
  lang: Locale;
  className?: string;
}) {
  const body = (
    <>
      <div className="relative aspect-square w-24 shrink-0 overflow-hidden rounded-xl bg-white">
        {gift.image ? (
          <ProductImage src={gift.image} alt="" fill sizes="96px" className="object-contain p-1" />
        ) : (
          <Gift weight="duotone" className="absolute inset-0 m-auto size-9 text-brand" aria-hidden />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="caption-3 inline-flex items-center gap-1 text-brand">
          <Gift weight="fill" className="size-3.5" aria-hidden />
          {t.offer.gift}
          {until && <span className="text-ink-soft">· {until}</span>}
        </p>
        <p className={`title-3 mt-1 text-ink ${gift.productSlug ? "group-hover:underline group-hover:underline-offset-4" : ""}`}>
          + {gift.name[lang]}
        </p>
        <p className="body-6 mt-0.5 text-ink-soft">{gift.productSlug ? t.offer.viewGift : t.offer.giftNote}</p>
      </div>
      {gift.productSlug && (
        <CaretRight
          weight="bold"
          className="size-4 shrink-0 text-ink-soft transition-transform duration-300 group-hover:translate-x-0.5"
          aria-hidden
        />
      )}
    </>
  );
  const box = "flex items-center gap-4 rounded-2xl border border-line bg-[#fbf6ee] p-3 pr-4";

  if (!gift.productSlug) return <aside className={`${box} ${className}`}>{body}</aside>;
  return (
    <aside className={className}>
      <Link
        href={`/${lang}/products/${gift.productSlug}`}
        className={`group ${box} transition-colors duration-300 hover:border-ink/30`}
      >
        {body}
      </Link>
    </aside>
  );
}

/**
 * On a gift's own product page: which products it comes free with, each linking to that product.
 * Lists nothing when the product is not a running offer's gift.
 */
export function GiftOf({ product, products, t, lang }: { product: Product; products: Product[]; t: T; lang: Locale }) {
  const givers = products.filter((p) => p.offer?.kind === "gift" && p.offer.gift?.productSlug === product.slug);
  if (givers.length === 0) return null;
  return (
    <ul className="mt-5 flex flex-col gap-2">
      {givers.map((p) => (
        <li key={p.slug}>
          <Link
            href={`/${lang}/products/${p.slug}`}
            className="group flex items-center gap-3 rounded-2xl border border-line bg-[#fbf6ee] p-3 pr-4 transition-colors duration-300 hover:border-ink/30"
          >
            <span className="relative isolate aspect-square w-14 shrink-0 overflow-hidden rounded-xl bg-[#ebebeb]">
              <ProductImage src={p.image} alt="" fill sizes="56px" className="object-cover mix-blend-multiply" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="caption-3 inline-flex items-center gap-1 text-brand">
                <Gift weight="fill" className="size-3.5" aria-hidden />
                {t.offer.gift}
              </span>
              <span className="body-6 mt-0.5 block text-ink group-hover:underline group-hover:underline-offset-4">
                {t.offer.giftWith.replace("{product}", p.name)}
              </span>
            </span>
            <CaretRight
              weight="bold"
              className="size-4 shrink-0 text-ink-soft transition-transform duration-300 group-hover:translate-x-0.5"
              aria-hidden
            />
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Bag and checkout: the free gift line under the item that earns it. */
export function GiftLine({ offer, qty, t, lang }: { offer: Offer | null | undefined; qty: number; t: T; lang: Locale }) {
  if (offer?.kind !== "gift" || !offer.gift) return null;
  return (
    <p className="body-6 mt-2 flex items-center gap-2 text-ink">
      <span className="relative inline-flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[#fbf6ee]">
        {offer.gift.image ? (
          <ProductImage src={offer.gift.image} alt="" fill sizes="32px" className="object-contain p-0.5" />
        ) : (
          <Gift weight="fill" className="size-4 text-brand" aria-hidden />
        )}
      </span>
      <span className="min-w-0">
        <span className="text-brand">{t.offer.gift}:</span>{" "}
        {offer.gift.productSlug ? (
          <Link
            href={`/${lang}/products/${offer.gift.productSlug}`}
            className="rounded-sm underline decoration-line underline-offset-4 hover:decoration-ink"
          >
            {offer.gift.name[lang]}
          </Link>
        ) : (
          offer.gift.name[lang]
        )}
        {qty > 1 && ` × ${qty}`} · {t.offer.free}
      </span>
    </p>
  );
}
