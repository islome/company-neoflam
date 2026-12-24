import type { Store } from "@/config/site";

/** Yandex Maps route from the visitor's location to the store. */
export function directionsLink(s: Pick<Store, "lat" | "lng">) {
  return s.lat !== null && s.lng !== null ? `https://yandex.uz/maps/?rtext=~${s.lat},${s.lng}&rtt=auto` : null;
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
