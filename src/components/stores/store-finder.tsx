"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Check, Copy, MagnifyingGlass, NavigationArrow, X } from "@phosphor-icons/react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/uz";
import type { Store } from "@/config/site";
import { directionsLink, locationText, writeClipboard } from "./store-links";
import { storeTitle } from "./store-locator";

const StoreMap = dynamic(() => import("./store-map").then((m) => m.StoreMap), {
  ssr: false,
  loading: () => <div className="h-full w-full animate-pulse bg-mist" />,
});

type Props = { stores: Store[]; t: Dictionary["stores"]; lang: Locale };

/**
 * The /stores page, laid out like Nike's "Find a Store": title, search and a store count on the left above a
 * divided list, and a map filling the rest of the screen on the right. On phones the map sits above the list.
 */
export function StoreFinder({ stores, t, lang }: Props) {
  const [selected, setSelected] = useState(stores.find((s) => s.lat !== null)?.id ?? stores[0]?.id ?? "");
  const [query, setQuery] = useState("");
  const now = useTashkentMinutes();

  const q = normalize(query);
  const shown = q ? stores.filter((s) => normalize(searchText(s, t)).includes(q)) : stores;

  const search = (value: string) => {
    setQuery(value);
    const next = normalize(value);
    const matches = next ? stores.filter((s) => normalize(searchText(s, t)).includes(next)) : stores;
    if (matches.length && !matches.some((s) => s.id === selected)) setSelected(matches[0].id);
  };

  // A pin picked on the map brings its row into view inside the list (never scrolls the page).
  const list = useRef<HTMLUListElement>(null);
  const shownSelected = useRef(selected);
  useEffect(() => {
    // Only when the selection changes, so the list opens at the top.
    if (shownSelected.current === selected) return;
    shownSelected.current = selected;
    const ul = list.current;
    const li = ul?.querySelector<HTMLElement>(`[data-store="${CSS.escape(selected)}"]`);
    if (!ul || !li || ul.scrollHeight <= ul.clientHeight) return;
    const top = li.offsetTop;
    const bottom = li.offsetTop + li.offsetHeight;
    if (top >= ul.scrollTop && bottom <= ul.scrollTop + ul.clientHeight) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    ul.scrollTo({ top: top < ul.scrollTop ? top : bottom - ul.clientHeight, behavior: reduce ? "auto" : "smooth" });
  }, [selected]);

  const [copied, setCopied] = useState<string | null>(null);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(copyTimer.current), []);
  const copy = async (store: Store) => {
    if (!(await writeClipboard(locationText(store, lang, t)))) return;
    setCopied(store.id);
    clearTimeout(copyTimer.current);
    copyTimer.current = setTimeout(() => setCopied(null), 2000);
  };

  return (
    <div className="grid border-t border-hairline lg:h-[calc(100svh-4.5rem)] lg:min-h-[560px] lg:grid-cols-[400px_minmax(0,1fr)] lg:grid-rows-[auto_minmax(0,1fr)] xl:grid-cols-[440px_minmax(0,1fr)]">
      <div className="px-4 pt-8 pb-4 sm:px-6 lg:col-start-1 lg:row-start-1">
        <h1 className="heading-5 text-ink">{t.pageTitle}</h1>

        <div className="relative mt-6">
          <MagnifyingGlass
            weight="bold"
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-ink"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => search(e.target.value)}
            placeholder={t.search}
            aria-label={t.search}
            className="body-3 h-12 w-full appearance-none rounded-full border border-hairline-strong bg-white pr-12 pl-12 text-ink transition-colors duration-300 placeholder:text-steel hover:border-ink focus:border-ink focus:outline-none [&::-webkit-search-cancel-button]:hidden"
          />
          {query && (
            <button
              type="button"
              onClick={() => search("")}
              aria-label={t.clear}
              className="absolute top-1/2 right-2 flex size-8 -translate-y-1/2 items-center justify-center rounded-full text-ink transition-colors duration-300 hover:bg-mist"
            >
              <X weight="bold" className="size-4" />
            </button>
          )}
        </div>

        <p className="body-6 mt-6 text-steel" aria-live="polite">
          {t.count.replace("{n}", String(shown.length))}
        </p>
      </div>

      <div className="h-72 border-y border-hairline sm:h-96 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:h-auto lg:border-y-0 lg:border-l">
        <StoreMap
          pins={stores.map((s) => ({ id: s.id, lat: s.lat, lng: s.lng, label: storeTitle(s, lang, t) }))}
          selected={selected}
          onSelect={setSelected}
          label={t.mapLabel}
          gestures={t.gestures}
          flat
        />
      </div>

      <div className="lg:col-start-1 lg:row-start-2 lg:min-h-0">
        {shown.length === 0 ? (
          <div className="border-t border-hairline px-4 py-8 sm:px-6">
            <p className="body-3 text-steel">{t.noResults}</p>
            <button
              type="button"
              onClick={() => search("")}
              className="button-sm mt-4 rounded-full border border-hairline-strong px-5 py-2 text-ink transition-colors duration-300 hover:border-ink"
            >
              {t.showAll}
            </button>
          </div>
        ) : (
          <ul
            ref={list}
            aria-label={t.mapLabel}
            className="relative border-t border-hairline [overflow-anchor:none] lg:h-full lg:overflow-y-auto lg:overscroll-contain lg:[scrollbar-width:thin]"
          >
            {shown.map((store) => {
              const active = store.id === selected;
              const status = openStatus(store.hours, now, t);
              const directions = directionsLink(store);
              return (
                <li
                  key={store.id}
                  data-store={store.id}
                  className={`border-b border-hairline transition-colors duration-300 ${active ? "bg-mist" : "hover:bg-mist/60"}`}
                >
                  <button
                    type="button"
                    onClick={() => setSelected(store.id)}
                    aria-pressed={active}
                    aria-label={`${t.showOnMap}: ${storeTitle(store, lang, t)}`}
                    className="block w-full px-4 pt-6 text-left sm:px-6"
                  >
                    <span className="flex flex-wrap items-baseline gap-x-2">
                      <span className="title-3 text-ink">{store.city[lang]}</span>
                      {store.kind && <span className="body-6 text-steel">{t.kinds[store.kind]}</span>}
                    </span>
                    <span className="body-3 mt-1 block text-steel">{store.address || t.noAddress}</span>
                    <span className="body-3 block text-steel">{store.city[lang]}</span>
                    <span className="body-3 mt-1 block min-h-6">
                      {status && (
                        <>
                          <span className={status.open ? "text-open" : "text-brand"}>{status.label}</span>
                          <span className="text-steel"> · {status.next}</span>
                        </>
                      )}
                    </span>
                  </button>

                  <div className={`flex flex-wrap gap-2 px-4 sm:px-6 ${active ? "pt-4 pb-6" : "pb-6"}`}>
                    {active && directions && (
                      <a
                        href={directions}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="button-sm inline-flex items-center gap-2 rounded-full bg-ink px-4 py-2 text-white transition-[background-color,transform] duration-300 hover:bg-ink/80 active:scale-[0.98]"
                      >
                        <NavigationArrow weight="fill" className="size-4 -scale-x-100" aria-hidden />
                        {t.directions}
                      </a>
                    )}
                    {active && (
                      <button
                        type="button"
                        onClick={() => copy(store)}
                        className="button-sm inline-flex items-center gap-2 rounded-full border border-hairline-strong bg-white px-4 py-2 text-ink transition-[border-color,transform] duration-300 hover:border-ink active:scale-[0.98]"
                      >
                        {copied === store.id ? (
                          <Check weight="bold" className="size-4 text-open" aria-hidden />
                        ) : (
                          <Copy weight="bold" className="size-4" aria-hidden />
                        )}
                        <span aria-live="polite">{copied === store.id ? t.copied : t.copy}</span>
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

/** Lower case, without apostrophe variants, so "Toshkent", "toshkent" and "Samarqand" all match. */
const normalize = (s: string) => s.toLocaleLowerCase().replace(/[‘’ʻʼ'`]/g, "").trim();

/** Every city spelling (uz, ru, en), the address and the store kind, so any language finds the store. */
const searchText = (s: Store, t: Dictionary["stores"]) =>
  [...Object.values(s.city), s.address, s.kind ? t.kinds[s.kind] : ""].join(" ");

/** "10:00 – 20:00" → [600, 1200] minutes after midnight, or null if the format is different. */
function parseHours(hours: string): [number, number] | null {
  const m = hours.match(/(\d{1,2}):(\d{2})\D+(\d{1,2}):(\d{2})/);
  return m ? [+m[1] * 60 + +m[2], +m[3] * 60 + +m[4]] : null;
}

function openStatus(hours: string, now: number | null, t: Dictionary["stores"]) {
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
function useTashkentMinutes() {
  return useSyncExternalStore(subscribeMinute, tashkentMinutes, () => null);
}
