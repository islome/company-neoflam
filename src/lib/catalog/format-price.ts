import type { Dictionary } from "@/i18n/dictionaries/uz";

/** "879 000 so‘m": space separated thousands, then the currency word for the language. */
export function formatPrice(price: number, t: Dictionary["catalog"]) {
  return `${price.toLocaleString("ru-RU")} ${t.currency}`;
}
