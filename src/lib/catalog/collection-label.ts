import type { Dictionary } from "@/i18n/dictionaries/uz";

/** "16 ta mahsulot" / "Товаров: 16" / "16 products", with the single form for one. */
export const countLabel = (n: number, t: Dictionary["collections"]) =>
  n === 1 ? t.countOne : t.count.replace("{n}", String(n));
