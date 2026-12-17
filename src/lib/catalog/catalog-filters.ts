import {
  categoryKeys,
  colorKeys,
  priceRanges,
  typeKeys,
  type CategoryKey,
  type ColorKey,
  type PriceKey,
  type Product,
  type TypeKey,
} from "@/data/catalog";

export const sortKeys = ["featured", "newest", "price-desc", "price-asc"] as const;
export type SortKey = (typeof sortKeys)[number];

export type Filters = {
  category: CategoryKey | null;
  types: TypeKey[];
  colors: ColorKey[];
  prices: PriceKey[];
  /** Brand slugs ("neoflam"), see brandSlug. */
  brands: string[];
  /** Collection (series) slugs ("fika", "fika-apex"), see brandSlug. */
  collections: string[];
  sort: SortKey;
};

export const emptyFilters: Filters = { category: null, types: [], colors: [], prices: [], brands: [], collections: [], sort: "featured" };

/** URL value for a brand or collection: "FIKA Apex" → "fika-apex". */
export const brandSlug = (collection: string) =>
  collection
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const brandOf = (p: Product) => p.brand || "Neoflam";

/** The brands that have products, most products first, as { slug, name } with the name in capitals. */
export function brandOptions(products: Product[]) {
  return tally(products.map(brandOf));
}

/** The collections (series) that have products, most products first, as { slug, name } with the name in capitals. */
export function collectionOptions(products: Product[]) {
  return tally(products.map((p) => p.collection));
}

function tally(names: (string | null | undefined)[]): { slug: string; name: string }[] {
  const tally = new Map<string, { slug: string; name: string; n: number }>();
  for (const name of names) {
    if (!name) continue;
    const slug = brandSlug(name);
    const b = tally.get(slug) ?? { slug, name: name.toUpperCase(), n: 0 };
    b.n++;
    tally.set(slug, b);
  }
  return [...tally.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name)).map(({ slug, name }) => ({ slug, name }));
}

const slugs = (raw: string | null) => (raw ?? "").split(",").filter((v) => /^[a-z0-9-]+$/.test(v));

const list = <T extends string>(raw: string | null, allowed: readonly T[]) =>
  (raw ?? "").split(",").filter((v): v is T => (allowed as readonly string[]).includes(v));

/** Reads filters from the URL. Unknown values are ignored. */
export function parseFilters(params: URLSearchParams): Filters {
  const category = params.get("category");
  const sort = params.get("sort");
  return {
    category: category && (categoryKeys as readonly string[]).includes(category) ? (category as CategoryKey) : null,
    types: list(params.get("type"), typeKeys),
    colors: list(params.get("color"), colorKeys),
    prices: list(params.get("price"), priceRanges.map((p) => p.key)),
    // Brands and collections come from the catalog, so any slug is kept here; one no product has matches nothing.
    brands: slugs(params.get("brand")),
    collections: slugs(params.get("collection")),
    sort: sort && (sortKeys as readonly string[]).includes(sort) ? (sort as SortKey) : "featured",
  };
}

export function serializeFilters(f: Filters): string {
  const p = new URLSearchParams();
  if (f.category) p.set("category", f.category);
  if (f.types.length) p.set("type", f.types.join(","));
  if (f.colors.length) p.set("color", f.colors.join(","));
  if (f.prices.length) p.set("price", f.prices.join(","));
  if (f.brands.length) p.set("brand", f.brands.join(","));
  if (f.collections.length) p.set("collection", f.collections.join(","));
  if (f.sort !== "featured") p.set("sort", f.sort);
  const s = p.toString();
  return s ? `?${s}` : "";
}

export const activeCount = (f: Filters) =>
  (f.category ? 1 : 0) + f.types.length + f.colors.length + f.prices.length + f.brands.length + f.collections.length;

const inPrice = (price: number | null, keys: PriceKey[]) =>
  price !== null &&
  keys.some((k) => {
    const r = priceRanges.find((x) => x.key === k)!;
    return price >= r.min && price < r.max;
  });

/** Filters ignoring one group, used to count options inside that group. */
type Group = "category" | "types" | "colors" | "prices" | "brands" | "collections";

function matches(p: Product, f: Filters, skip?: Group) {
  if (skip !== "category" && f.category && p.category !== f.category) return false;
  if (skip !== "types" && f.types.length && !(p.type && f.types.includes(p.type))) return false;
  if (skip !== "colors" && f.colors.length && !p.colors.some((c) => f.colors.includes(c))) return false;
  if (skip !== "prices" && f.prices.length && !inPrice(p.price, f.prices)) return false;
  if (skip !== "brands" && f.brands.length && !f.brands.includes(brandSlug(brandOf(p)))) return false;
  if (skip !== "collections" && f.collections.length && !(p.collection && f.collections.includes(brandSlug(p.collection)))) {
    return false;
  }
  return true;
}

export function applyFilters(products: Product[], f: Filters): Product[] {
  const out = products.filter((p) => matches(p, f));
  const byPrice = (dir: 1 | -1) => (a: Product, b: Product) => {
    // Products without a confirmed price always go last.
    if (a.price === null || b.price === null) {
      if (a.price === b.price) return a.rank - b.rank;
      return a.price === null ? 1 : -1;
    }
    return (a.price - b.price) * dir || a.rank - b.rank;
  };
  switch (f.sort) {
    case "newest":
      return out.sort((a, b) => b.addedAt.localeCompare(a.addedAt) || a.rank - b.rank);
    case "price-asc":
      return out.sort(byPrice(1));
    case "price-desc":
      return out.sort(byPrice(-1));
    default:
      return out.sort((a, b) => a.rank - b.rank);
  }
}

/** How many products each option would show, given the other active filters. */
export function facetCounts(products: Product[], f: Filters) {
  const count = <K extends string>(keys: readonly K[], group: Group, has: (p: Product, k: K) => boolean) =>
    Object.fromEntries(
      keys.map((k) => [k, products.filter((p) => matches(p, f, group) && has(p, k)).length]),
    ) as Record<K, number>;

  return {
    category: count(categoryKeys, "category", (p, k) => p.category === k),
    types: count(typeKeys, "types", (p, k) => p.type === k),
    colors: count(colorKeys, "colors", (p, k) => p.colors.includes(k)),
    prices: count(priceRanges.map((r) => r.key), "prices", (p, k) => inPrice(p.price, [k])),
    brands: brandOptions(products).map((b) => ({
      ...b,
      count: products.filter((p) => matches(p, f, "brands") && brandSlug(brandOf(p)) === b.slug).length,
    })),
    collections: collectionOptions(products).map((c) => ({
      ...c,
      count: products.filter((p) => matches(p, f, "collections") && p.collection && brandSlug(p.collection) === c.slug).length,
    })),
    total: products.filter((p) => matches(p, f, "category")).length,
  };
}
