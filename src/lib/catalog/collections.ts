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

/**
 * Collections built from the products' `collection` field, biggest first.
 * Each lists cookware first, then storage, tableware and gadgets, in catalog order within each. `min` drops collections with fewer products (one product is a
 * product, not a collection to browse).
 */
export async function getCollections(min = 1) {
  const groups = new Map<string, { name: string; products: Product[] }>();
  for (const p of await getProducts()) {
    if (!p.collection) continue;
    const slug = collectionSlug(p.collection);
    if (!slug) continue;
    const group = groups.get(slug) ?? { name: p.collection, products: [] };
    group.products.push(p);
    groups.set(slug, group);
  }

  return [...groups.entries()]
    .filter(([, g]) => g.products.length >= min)
    .sort(([, a], [, b]) => b.products.length - a.products.length || a.name.localeCompare(b.name))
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

export async function getCollection(slug: string) {
  return (await getCollections()).find((c) => c.slug === slug) ?? null;
}
