import { Gift, Tag } from "@phosphor-icons/react/dist/ssr";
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
    return (
      <aside className="mt-5 flex items-center gap-4 rounded-2xl border border-line bg-[#fbf6ee] p-3 pr-4">
        <div className="relative aspect-square w-24 shrink-0 overflow-hidden rounded-xl bg-white">
          {offer.gift.image ? (
            <ProductImage src={offer.gift.image} alt="" fill sizes="96px" className="object-contain p-1" />
          ) : (
            <Gift weight="duotone" className="absolute inset-0 m-auto size-9 text-brand" aria-hidden />
          )}
        </div>
        <div className="min-w-0">
          <p className="caption-3 inline-flex items-center gap-1 text-brand">
            <Gift weight="fill" className="size-3.5" aria-hidden />
            {t.offer.gift}
            {until && <span className="text-ink-soft">· {until}</span>}
          </p>
          <p className="title-3 mt-1 text-ink">+ {offer.gift.name[lang]}</p>
          <p className="body-6 mt-0.5 text-ink-soft">{t.offer.giftNote}</p>
        </div>
      </aside>
    );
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
        <span className="text-brand">{t.offer.gift}:</span> {offer.gift.name[lang]}
        {qty > 1 && ` × ${qty}`} · {t.offer.free}
      </span>
    </p>
  );
}
