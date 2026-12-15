"use client";

import { useSyncExternalStore } from "react";
import type { Dictionary } from "@/i18n/dictionaries/uz";
import type { Store } from "@/config/site";

/* Search and opening-hours helpers shared by the /stores page and the checkout pickup list. */

/** Lower case, without apostrophe variants, so "Toshkent", "toshkent" and "Samarqand" all match. */
export const normalize = (s: string) => s.toLocaleLowerCase().replace(/[‘’ʻʼ'`]/g, "").trim();

/** Every city spelling (uz, ru, en), the address and the store kind, so any language finds the store. */
export const searchText = (s: Store, t: Dictionary["stores"]) =>
  [...Object.values(s.city), s.address, s.kind ? t.kinds[s.kind] : ""].join(" ");

/** "10:00 – 20:00" → [600, 1200] minutes after midnight, or null if the format is different. */
function parseHours(hours: string): [number, number] | null {
  const m = hours.match(/(\d{1,2}):(\d{2})\D+(\d{1,2}):(\d{2})/);
  return m ? [+m[1] * 60 + +m[2], +m[3] * 60 + +m[4]] : null;
}

export function openStatus(hours: string, now: number | null, t: Dictionary["stores"]) {
  const range = parseHours(hours);
  if (now === null || !range) return null;
  const [from, to] = range;
  const [opens, closes] = hours.match(/\d{1,2}:\d{2}/g)!;
  const open = now >= from && now < to;
  return open
    ? { open, label: t.open, next: t.closesAt.replace("{time}", closes) }
    : { open, label: t.closed, next: t.opensAt.replace("{time}", opens) };
}

// All stores are in Uzbekistan, so opening times are checked against Tashkent time whatever the visitor's clock says.
const tashkentClock = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Tashkent",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

function tashkentMinutes() {
  const parts = tashkentClock.formatToParts(new Date());
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return get("hour") * 60 + get("minute");
}

const subscribeMinute = (onChange: () => void) => {
  const id = setInterval(onChange, 30_000);
  return () => clearInterval(id);
};

/** Minutes after midnight in Tashkent, updated every half minute. null on the server, so the status renders after hydration. */
export function useTashkentMinutes() {
  return useSyncExternalStore(subscribeMinute, tashkentMinutes, () => null);
}
