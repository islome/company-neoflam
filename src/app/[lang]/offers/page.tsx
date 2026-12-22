import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { hasLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { getRunningOffers } from "@/lib/catalog/offers";
import { getProducts } from "@/lib/catalog/products";
import { ProductCard } from "@/components/catalog/product-card";
import { OfferFeature } from "@/components/offers/offer-feature";
import { GiftCard, offerUntil } from "@/components/offers/offer-bits";
import { Reveal } from "@/components/ui/reveal";
import { TitleSnow } from "@/components/layout/title-snow";

export async function generateMetadata({ params }: PageProps<"/[lang]/offers">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const { offers: t } = await getDictionary(lang);
  return {
    title: `${t.title} · Neoflam`,
    description: t.description,
    alternates: { canonical: `/${lang}/offers` },
  };
}

/** Every running offer: its campaign card, then the products it covers. */
export default async function OffersPage({ params }: PageProps<"/[lang]/offers">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const [dict, offers, products] = await Promise.all([getDictionary(lang), getRunningOffers(), getProducts()]);
  const { offers: t, catalog } = dict;

  const groups = offers
    .map((offer) => ({ offer, products: products.filter((p) => p.offer?.slug === offer.slug) }))
    .filter((g) => g.products.length > 0);

  return (
    <main id="main" className="mx-auto max-w-6xl px-4 pb-24 sm:px-6">
      <Reveal className="pt-8 pb-12 lg:pt-12">
        <h1 className="heading-3 md:heading-2 relative text-ink">
          {t.title}
          <TitleSnow />
        </h1>
        <p className="body-3 mt-4 text-ink-soft">{t.description}</p>
      </Reveal>

      {groups.length === 0 ? (
        <div className="rounded-3xl bg-mist px-6 py-16 text-center">
          <p className="body-3 text-ink">{t.empty}</p>
          <Link
            href={`/${lang}/products`}
            className="button-sm mt-6 inline-flex items-center rounded-full bg-ink px-5 py-2.5 text-white transition-[background-color,transform] duration-300 hover:bg-ink/85 active:scale-[0.98]"
          >
            {t.browse}
          </Link>
        </div>
      ) : (
        <div className="flex flex-col gap-24">
          {groups.map(({ offer, products: inOffer }, i) => (
            <section key={offer.slug} id={offer.slug} aria-labelledby={`${offer.slug}-title`} className="scroll-mt-28">
              <OfferFeature
                id={`${offer.slug}-title`}
                offer={offer}
                href={inOffer.length === 1 ? `/${lang}/products/${inOffer[0].slug}` : `#${offer.slug}-products`}
                t={t}
                catalogT={catalog}
                lang={lang}
                preload={i === 0}
                portrait
                image={offer.pageImage ?? offer.bannerImage}
                // The products are listed right below, so the card says what you get rather than what to buy.
                title={offer.pageTitle?.[lang] ?? (offer.gift ? t.giftTitle : offer.title[lang])}
                {...(offer.gift && {
                  text: (inOffer.length === 1 ? t.giftTextOne : t.giftTextMany).replace("{gift}", offer.gift.name[lang]),
                })}
              />
              {offer.gift?.productSlug && (
                // The gift is a catalog product too: a card that opens its own page.
                <GiftCard
                  gift={offer.gift}
                  until={offerUntil(offer.endsAt, catalog, lang)}
                  t={catalog}
                  lang={lang}
                  className="mt-8 max-w-md"
                />
              )}
              <h3 id={`${offer.slug}-products`} className="title-2 mt-12 text-ink">
                {t.products}
              </h3>
              <ul className="mt-6 grid grid-cols-2 gap-x-3 gap-y-12 lg:grid-cols-3">
                {inOffer.map((p) => (
                  <li key={p.slug}>
                    <ProductCard product={p} t={catalog} lang={lang} />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </main>
  );
}
