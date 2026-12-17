import type { CategoryKey, ColorKey, FeatureKey, Product } from "@/data/catalog";

/** What the Studio's product picker (and the set form) needs to know about each product. */
export type PickOption = {
  slug: string;
  name: string;
  image: string;
  price: number | null;
  colors: ColorKey[];
  collection: string | null;
  brand: string;
  category: CategoryKey;
  features: FeatureKey[];
  active: boolean;
  /** Sets are left out of the picker's results: a set is made of products, not of other sets. */
  isSet: boolean;
};

/** Picker data for each product, built on the server from the Studio's product list. */
export function toPickOptions(products: (Product & { active: boolean })[]): PickOption[] {
  return products.map((p) => ({
    slug: p.slug,
    name: p.name,
    image: p.image,
    price: p.price,
    colors: p.colors,
    collection: p.collection ?? null,
    brand: p.brand || "Neoflam",
    category: p.category,
    features: p.features ?? [],
    active: p.active,
    isSet: (p.setItems?.length ?? 0) > 0,
  }));
}
