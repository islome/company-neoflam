import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/uz";
import { getRunningOffers } from "@/lib/catalog/offers";
import { getProducts } from "@/lib/catalog/products";
import { OfferFeature } from "@/components/offers/offer-feature";

/**
 * Seasonal banner on the home page: the first running offer (by sort order in neoflam_offers). Shows nothing
 * when no offer runs, so it appears and disappears with the campaign.
 */
export async function OfferBanner({
  t,
  catalogT,
  lang,
}: {
  t: Dictionary["offers"];
  catalogT: Dictionary["catalog"];
  lang: Locale;
}) {
  const [offers, products] = await Promise.all([getRunningOffers(), getProducts()]);
  // Only offers whose products are on sale here (a product may be hidden or unpriced).
  const live = offers.filter((o) => products.some((p) => p.offer?.slug === o.slug));
  const offer = live[0];
  if (!offer) return null;

  const inOffer = products.filter((p) => p.offer?.slug === offer.slug);
  const href = inOffer.length === 1 ? `/${lang}/products/${inOffer[0].slug}` : `/${lang}/offers#${offer.slug}`;

  return (
    <section aria-labelledby="offer-title" className="mx-auto max-w-6xl px-4 pt-12 pb-4 sm:px-6">
      <OfferFeature
        id="offer-title"
        offer={offer}
        href={href}
        t={t}
        catalogT={catalogT}
        lang={lang}
        more={{ href: `/${lang}/offers`, label: t.more }}
      />
    </section>
  );
}
