import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/uz";
import { getCollections, type CollectionSummary } from "@/lib/catalog/collections";
import { CollectionsCarousel } from "./collections-carousel";

/**
 * Neoflam collections on the home page, built from the products' collection (FIKA, Bien, Noblesse...).
 * A collection needs at least two products to show here; single products are still in the catalog.
 */
export async function Collections({
  t,
  catalogT,
  lang,
}: {
  t: Dictionary["collections"];
  catalogT: Dictionary["catalog"];
  lang: Locale;
}) {
  // Only the card data goes to the browser, not every product.
  const collections = (await getCollections(2, t.setsName)).map(
    ({ slug, name, images, count, fromPrice }): CollectionSummary => ({ slug, name, images, count, fromPrice }),
  );
  if (!collections.length) return null;
  return <CollectionsCarousel collections={collections} t={t} catalogT={catalogT} lang={lang} />;
}
