import type { Product } from "@/data/catalog";

/**
 * A product's uploaded lid can be sold on its own, next to the product. In the bag and on orders it is a line of its
 * own whose slug is "lid:<product slug>" (as a free gift's is "gift:<offer slug>"), with its own price.
 */
const PREFIX = "lid:";

export const lidSlug = (product: string) => `${PREFIX}${product}`;

/** The slug of the product a bag or order line belongs to: a lid's product, or the product itself. */
export const productSlug = (line: string) => (line.startsWith(PREFIX) ? line.slice(PREFIX.length) : line);

/** Everything a bag line can be, by slug: the products and the lids that have a price of their own. */
export function sellable(products: Product[], t: { lid: { name: string }; cm: string }): Map<string, Product> {
  const all = new Map(products.map((p) => [p.slug, p]));
  for (const p of products) {
    if (!p.lid?.price) continue;
    all.set(lidSlug(p.slug), {
      ...p,
      slug: lidSlug(p.slug),
      name: `${t.lid.name} ${p.lid.sizeCm} ${t.cm} · ${p.name}`,
      price: p.lid.price,
      // The product's offer, sizes and colours are not the lid's.
      offer: null,
      listPrice: null,
      variants: [],
      colors: [],
      setItems: [],
      lid: null,
    });
  }
  return all;
}

/** Staff's answers about a lid as typed in the Studio. */
export type LidTermsInput = { sizeCm: string; price: string; included: boolean };

/** A lid's size, and its price in so‘m: null when it comes with the product at no extra charge. */
export type LidTerms = { sizeCm: number; price: number | null };

/** Checks a lid's size and price. Used by the Studio's forms and again on the server. Throws what to correct. */
export function readLidTerms(input: LidTermsInput): LidTerms {
  const sizeCm = Number(input.sizeCm);
  if (!(sizeCm > 0 && sizeCm <= 100)) throw new Error("Enter the lid's size in cm.");
  if (input.included) return { sizeCm, price: null };
  const price = Math.round(Number(input.price));
  if (!(price > 0 && price <= 1_000_000_000)) {
    throw new Error("Enter the lid's price, or tick that it is included in the product's price.");
  }
  return { sizeCm, price };
}
