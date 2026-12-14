import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/uz";
import type { Store } from "@/config/site";

/** The store's own map link, or a Yandex Maps pin built from its coordinates. */
export function mapLink(s: Store) {
  if (s.mapUrl) return s.mapUrl;
  return s.lat !== null && s.lng !== null ? `https://yandex.uz/maps/?pt=${s.lng},${s.lat}&z=17&l=map` : null;
}

/** Yandex Maps route from the visitor's location to the store. */
export function directionsLink(s: Store) {
  return s.lat !== null && s.lng !== null ? `https://yandex.uz/maps/?rtext=~${s.lat},${s.lng}&rtt=auto` : null;
}

/** Text put on the clipboard: address, city and a map link people can paste into a taxi or maps app. */
export function locationText(s: Store, lang: Locale, t: Dictionary["stores"]) {
  const line = [s.address || t.noAddress, s.city[lang]].join(", ");
  const link = mapLink(s);
  return link ? `${line}\n${link}` : line;
}

export async function writeClipboard(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Older browsers and non-HTTPS previews: fall back to a hidden textarea.
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.cssText = "position:fixed;opacity:0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    return ok;
  }
}
