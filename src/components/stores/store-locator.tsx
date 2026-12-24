"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef } from "react";
import { Check, MapPin } from "@phosphor-icons/react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/uz";
import type { Store } from "@/config/site";
import { storeTitle } from "@/data/partners";

// MapLibre only runs in the browser; show a map shaped placeholder until it loads.
const StoreMap = dynamic(() => import("./store-map").then((m) => m.StoreMap), {
  ssr: false,
  loading: () => <div className="h-full min-h-80 w-full animate-pulse rounded-3xl bg-mist" />,
});

type Props = {
  stores: Store[];
  t: Dictionary["stores"];
  lang: Locale;
  value: string;
  onChange: (id: string) => void;
};

/** Pickup store chooser for the bag: radio list on the left, map with one pin per store on the right (above the list on phones). */
export function StoreLocator({ stores, t, lang, value, onChange }: Props) {
  // A pin picked on the map brings its row into view inside the list, which scrolls on its own from md up.
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const ul = list.current;
    const li = ul?.querySelector<HTMLElement>(`[data-store="${CSS.escape(value)}"]`);
    if (!ul || !li || ul.scrollHeight <= ul.clientHeight) return;
    const top = li.offsetTop - 4;
    const bottom = li.offsetTop + li.offsetHeight + 4;
    if (top < ul.scrollTop) ul.scrollTop = top;
    else if (bottom > ul.scrollTop + ul.clientHeight) ul.scrollTop = bottom - ul.clientHeight;
  }, [value]);

  return (
    <div className="grid gap-6 md:grid-cols-[minmax(0,320px)_minmax(0,1fr)]">
      <ul
        ref={list}
        className="relative flex flex-col gap-2 p-1 md:h-[420px] md:overflow-y-auto md:overscroll-contain md:[scrollbar-width:thin]"
        role="radiogroup"
        aria-label={t.mapLabel}
      >
        {stores.map((store) => {
          const active = store.id === value;
          return (
            <li key={store.id} data-store={store.id}>
              <button
                type="button"
                onClick={() => onChange(store.id)}
                role="radio"
                aria-checked={active}
                aria-label={`${t.showOnMap}: ${storeTitle(store, lang)}`}
                className={`flex w-full items-center gap-3 rounded-2xl p-3 text-left transition-[background-color,box-shadow] duration-300 ${
                  active
                    ? "bg-white shadow-[0_8px_24px_rgba(20,20,20,0.06)] ring-2 ring-ink"
                    : "bg-white ring-1 ring-line hover:ring-ink/40"
                }`}
              >
                <span
                  className={`flex size-9 shrink-0 items-center justify-center rounded-xl transition-colors duration-300 ${
                    active ? "bg-brand text-white" : "bg-mist text-brand"
                  }`}
                >
                  {active ? <Check weight="bold" className="size-4" /> : <MapPin weight="fill" className="size-4" />}
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="flex items-center gap-2">
                    <span className="title-3 line-clamp-1 text-ink">{store.name}</span>
                    {store.branch && <span className="body-6 shrink-0 text-steel">{store.branch[lang]}</span>}
                  </span>
                  <span className="body-6 mt-0.5 line-clamp-1 text-ink-soft" title={store.address[lang] || undefined}>
                    {store.address[lang] || t.noAddress}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <div className="order-first h-72 md:order-none md:h-[420px]">
        <StoreMap
          pins={stores.map((s) => ({ id: s.id, lat: s.lat, lng: s.lng, label: storeTitle(s, lang) }))}
          selected={value}
          onSelect={onChange}
          label={t.mapLabel}
          gestures={t.gestures}
          focusSelected
        />
      </div>
    </div>
  );
}
