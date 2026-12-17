import "server-only";
import { categoryKeys, type Product } from "@/data/catalog";
import { getProducts } from "./products";

export type CollectionSummary = {
  slug: string;
  name: string;
  /** Photos of the first products, for the card. */
  images: string[];
  count: number;
  /** Lowest price in the collection, null when no product has one. */
  fromPrice: number | null;
};

export const collectionSlug = (name: string) =>
  name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/** Web address of the collection that gathers every set. */
export const SETS_SLUG = "sets";

/**
 * Collections built from the products' `collection` field, biggest first.
 * With `setsName` (the localized "Sets"), a Sets collection comes first: every product that lists pieces (a set),
 * whatever its brand, so a set made in the Studio joins it on its own.
 * Each lists cookware first, then storage, tableware and gadgets, in catalog order within each. `min` drops collections with fewer products (one product is a
 * product, not a collection to browse).
 */
export async function getCollections(min = 1, setsName?: string) {
  const groups = new Map<string, { name: string; products: Product[] }>();
  const products = await getProducts();
  if (setsName) {
    const sets = products.filter((p) => (p.setItems?.length ?? 0) > 0);
    if (sets.length) groups.set(SETS_SLUG, { name: setsName, products: sets });
  }
  for (const p of products) {
    if (!p.collection) continue;
    const slug = collectionSlug(p.collection);
    if (!slug || slug === SETS_SLUG) continue;
    const group = groups.get(slug) ?? { name: p.collection, products: [] };
    group.products.push(p);
    groups.set(slug, group);
  }

  return [...groups.entries()]
    .filter(([, g]) => g.products.length >= min)
    .sort(
      ([aSlug, a], [bSlug, b]) =>
        Number(bSlug === SETS_SLUG) - Number(aSlug === SETS_SLUG) ||
        b.products.length - a.products.length ||
        a.name.localeCompare(b.name),
    )
    .map(([slug, g]) => {
      // Stable sort: the catalog order stays within each category.
      g.products.sort((a, b) => categoryKeys.indexOf(a.category) - categoryKeys.indexOf(b.category));
      const prices = g.products.map((p) => p.price).filter((n): n is number => n !== null);
      const summary: CollectionSummary = {
        slug,
        name: g.name,
        images: g.products.map((p) => p.image).filter(Boolean).slice(0, 3),
        count: g.products.length,
        fromPrice: prices.length ? Math.min(...prices) : null,
      };
      return { ...summary, products: g.products };
    });
}

export async function getCollection(slug: string, setsName?: string) {
  return (await getCollections(1, setsName)).find((c) => c.slug === slug) ?? null;
}
