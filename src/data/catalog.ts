/**
 * Product types and the fixed option lists (categories, colours, feature tags, price ranges).
 * The products themselves are added in the Studio (/[lang]/studio/new) and live in Supabase.
 * A null price shows "price coming soon".
 */
import type { Locale } from "@/i18n/config";
import type { Variant } from "./variants";

export const categoryKeys = ["cookware", "storage", "tableware", "gadget"] as const;
export type CategoryKey = (typeof categoryKeys)[number];

/** Cookware type, set per product in the Studio. Drives the "Turi" filter and the home page category cards. */
export const typeKeys = ["pots", "pans", "deep"] as const;
export type TypeKey = (typeof typeKeys)[number];

export const colorKeys = ["cream", "white", "yellow", "pink", "red", "blue", "brown", "black", "clear", "multi"] as const;
export type ColorKey = (typeof colorKeys)[number];

/** Product feature tags shown under the price (labels live in the dictionaries under catalog.features). */
export const featureKeys = [
  "pfasFree",
  "ceramic",
  "induction",
  "ovenSafe",
  "dishwasher",
  "microwave",
  "woodHandle",
  "glassLid",
  "airtight",
] as const;
export type FeatureKey = (typeof featureKeys)[number];

/** Swatch fill for each colour filter. `clear` and `multi` get special swatches. */
export const colorSwatch: Record<ColorKey, string> = {
  cream: "#ede3d1",
  white: "#ffffff",
  yellow: "#f2cf5b",
  pink: "#e9b8b0",
  red: "#b3261e",
  blue: "#3f6fa8",
  brown: "#7a5236",
  black: "#1a1a1a",
  clear: "transparent",
  multi: "conic",
};

/** Price buckets in UZS. Shown only once products carry prices. */
export const priceRanges = [
  { key: "0-300", min: 0, max: 300_000 },
  { key: "300-600", min: 300_000, max: 600_000 },
  { key: "600-1000", min: 600_000, max: 1_000_000 },
  { key: "1000+", min: 1_000_000, max: Infinity },
] as const;
export type PriceKey = (typeof priceRanges)[number]["key"];

/** A special offer, from the neoflam_offers table: a free gift with the product, or a discount. */
export type Offer = {
  slug: string;
  kind: "gift" | "percent" | "amount";
  productSlugs: string[];
  /** kind "percent": how many percent off. */
  percent: number | null;
  /** kind "amount": so‘m off each item. */
  amount: number | null;
  /**
   * kind "gift": what comes free with each item bought. productSlug: the catalog product the gift is, so the
   * customer can open its page (null when the gift is not sold on its own).
   */
  gift: { name: Record<Locale, string>; image: string | null; productSlug: string | null } | null;
  title: Record<Locale, string>;
  /** Heading on the offers page, when it should differ from `title`. */
  pageTitle: Record<Locale, string> | null;
  text: Record<Locale, string>;
  /** Campaign photo for the home banner and the offers page. */
  bannerImage: string | null;
  /** Photo for the offer's card on the offers page (3:4); the page falls back to bannerImage. */
  pageImage: string | null;
  /** Round sticker (transparent image) for the top-right corner of product cards. */
  badgeImage: string | null;
  /** ISO time the offer ends, or null when it runs until switched off. */
  endsAt: string | null;
};

export type Product = {
  slug: string;
  name: string;
  category: CategoryKey;
  /** Pots, frying pans or deep pans. null for products that are none of these (storage, tableware...). */
  type: TypeKey | null;
  colors: ColorKey[];
  /** Price in UZS. null until confirmed. */
  price: number | null;
  image: string;
  tagline: Record<Locale, string>;
  /** Lower comes first in the "featured" sort. */
  rank: number;
  /** Date the collection was added to the catalog (YYYY-MM-DD). Drives the "newest" sort. */
  addedAt: string;
  /** Extra photos for the detail page gallery (uploaded in the Studio). */
  gallery?: string[];
  /** Feature tags shown under the price. */
  features?: FeatureKey[];
  /** Sizes in the collection, shown as size buttons on the product page. */
  variants?: Variant[];
  /** Collection (series) name, e.g. "FIKA" or "Bien". null for products outside a collection. */
  collection?: string | null;
  /** Maker, e.g. "Neoflam" (nearly everything). The series is `collection`. */
  brand?: string;
  /** The running offer on this product, if any. While a discount runs, `price` is the reduced price. */
  offer?: Offer | null;
  /** Price before the running discount (only set while one runs). */
  listPrice?: number | null;
  /** For a set (such as "FIKA 6 set"): slugs of the products it contains. Empty for other products. */
  setItems?: string[];
  /** false when staff marked it sold out in the Studio: shown as out of stock and can't be ordered. */
  inStock?: boolean;
  /**
   * The lid uploaded for its 3D model in the Studio. price: what it costs on top of the product, in UZS (null when the
   * product's price includes it). Filled by getProducts.
   */
  lid?: { sizeCm: number; price: number | null } | null;
};
