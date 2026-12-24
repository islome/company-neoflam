"use client";

import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { CaretLeft, CaretRight, Crosshair, Info, MagnifyingGlass, X } from "@phosphor-icons/react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/uz";
import type { Store } from "@/config/site";
import { type Coords, distanceKm, formatKm } from "@/lib/geo";
import { storeTitle } from "@/data/partners";
import { normalize, openStatus, searchText, useTashkentMinutes } from "@/components/stores/store-hours";

const EASE = [0.22, 1, 0.36, 1] as const;

/** Stores closer than this count as "nearby", like Nike's 50 km. */
const NEARBY_KM = 50;

type Geo =
  | { status: "idle" | "locating" | "denied" | "failed" }
  | { status: "on"; coords: Coords };

type Props = {
  stores: Store[];
  value: string | null;
  onChange: (id: string) => void;
  lang: Locale;
  t: Dictionary["checkout"];
  storesT: Dictionary["stores"];
  error?: string;
  /** Ask for the location straight away (the customer has just chosen "Pick up"). */
  locateNow?: boolean;
};

/**
 * Pickup store chooser for checkout, without a map: the customer's location (when they allow it) sorts
 * the stores by distance and splits off the ones within 50 km. A search box filters by name or address.
 */
export function PickupStores({ stores, value, onChange, lang, t, storesT, error, locateNow }: Props) {
  // Rendered only in the browser (after the bag loads), so navigator is available here.
  const [geo, setGeo] = useState<Geo>(() =>
    !locateNow ? { status: "idle" } : "geolocation" in navigator ? { status: "locating" } : { status: "failed" },
  );
  const [query, setQuery] = useState("");
  const [browse, setBrowse] = useState(0);
  const now = useTashkentMinutes();
  const reduce = useReducedMotion();

  /** Ask the browser for the position; state only changes in its callbacks. */
  const request = useCallback(
    (pickNearest: boolean) => {
      navigator.geolocation.getCurrentPosition(
        ({ coords }) => {
          const here = { lat: coords.latitude, lng: coords.longitude };
          setGeo({ status: "on", coords: here });
          // Preselect the closest store, but never override a store the customer already chose.
          if (pickNearest) {
            const nearest = stores
              .filter((s) => s.lat !== null && s.lng !== null)
              .map((s) => ({ s, km: distanceKm(here, { lat: s.lat!, lng: s.lng! }) }))
              .sort((a, b) => a.km - b.km)[0];
            if (nearest) onChange(nearest.s.id);
          }
        },
        (err) => setGeo({ status: err.code === err.PERMISSION_DENIED ? "denied" : "failed" }),
        { enableHighAccuracy: false, timeout: 10_000, maximumAge: 5 * 60_000 },
      );
    },
    [stores, onChange],
  );

  const locate = (pickNearest: boolean) => {
    if (!("geolocation" in navigator)) return setGeo({ status: "failed" });
    setGeo({ status: "locating" });
    request(pickNearest);
  };

  // Use the location right away when the customer just picked "Pick up" or already allowed it before;
  // otherwise wait for the "Use my location" button rather than prompting on page load.
  useEffect(() => {
    let cancelled = false;
    const pickNearest = value === null;
    if (locateNow) {
      if ("geolocation" in navigator) request(pickNearest);
      return;
    }
    navigator.permissions
      ?.query({ name: "geolocation" })
      .then((p) => {
        if (cancelled || p.state !== "granted") return;
        setGeo({ status: "locating" });
        request(pickNearest);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
    // Run once when the pickup list opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const q = normalize(query);
  const rows = stores
    .filter((s) => !q || normalize(searchText(s)).includes(q))
    .map((s) => ({
      store: s,
      km:
        geo.status === "on" && s.lat !== null && s.lng !== null
          ? distanceKm(geo.coords, { lat: s.lat, lng: s.lng })
          : null,
    }));
  if (geo.status === "on") rows.sort((a, b) => (a.km ?? Infinity) - (b.km ?? Infinity));
  const noneNearby = geo.status === "on" && !rows.some((r) => r.km !== null && r.km <= NEARBY_KM);

  // One store at a time, like Nike's pickup points. The selected store is the one on show; paging selects
  // the next one. While nothing is selected yet (or the search hides it), "browse" remembers the position.
  const selectedIndex = rows.findIndex((r) => r.store.id === value);
  const index = selectedIndex >= 0 ? selectedIndex : Math.min(browse, Math.max(rows.length - 1, 0));
  const shown = rows[index];
  const status = shown ? openStatus(shown.store.hours, now, storesT) : null;
  const go = (i: number) => {
    setBrowse(i);
    onChange(rows[i].store.id);
  };

  const message =
    geo.status === "idle"
      ? t.near.idle
      : geo.status === "locating"
        ? t.near.locating
        : geo.status === "denied"
          ? t.near.denied
          : geo.status === "failed"
            ? t.near.failed
            : null;

  return (
    <div>
      <div className="relative">
        <MagnifyingGlass
          weight="bold"
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-ink"
        />
        <input
          type="search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setBrowse(0);
          }}
          placeholder={storesT.search}
          aria-label={storesT.search}
          className="body-3 h-14 w-full appearance-none rounded-xl border border-hairline-strong bg-white pr-24 pl-12 text-ink transition-colors duration-300 placeholder:text-steel hover:border-ink/40 focus:border-ink focus:ring-1 focus:ring-ink focus:outline-none [&::-webkit-search-cancel-button]:hidden"
        />
        <div className="absolute top-1/2 right-2 flex -translate-y-1/2 items-center gap-1">
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setBrowse(0);
              }}
              aria-label={storesT.clear}
              className="flex size-10 items-center justify-center rounded-full text-ink transition-colors duration-300 hover:bg-mist"
            >
              <X weight="bold" className="size-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => locate(value === null)}
            aria-label={t.near.locate}
            title={t.near.locate}
            aria-busy={geo.status === "locating"}
            className={`flex size-10 items-center justify-center rounded-full transition-colors duration-300 hover:bg-mist ${
              geo.status === "on" ? "text-brand" : "text-ink"
            }`}
          >
            <Crosshair weight={geo.status === "on" ? "fill" : "bold"} className={`size-5 ${geo.status === "locating" ? "animate-pulse" : ""}`} />
          </button>
        </div>
      </div>

      {message && (
        <div
          className="mt-4 flex flex-col items-start gap-3 rounded-2xl bg-mist p-4 sm:flex-row sm:items-center sm:gap-4"
          aria-live="polite"
        >
          <p className="body-6 flex flex-1 items-start gap-2 text-ink">
            <Info weight="bold" className="mt-0.5 size-4 shrink-0" aria-hidden />
            {message}
          </p>
          {geo.status !== "locating" && (
            <button
              type="button"
              onClick={() => locate(value === null)}
              className="button-sm rounded-full bg-ink px-4 py-2 text-white transition-[background-color,transform] duration-300 hover:bg-ink/85 active:scale-[0.98]"
            >
              {t.near.locate}
            </button>
          )}
        </div>
      )}

      {error && (
        <p className="caption-5 mt-4 text-brand" role="alert">
          {error}
        </p>
      )}

      {noneNearby && (
        <>
          <h3 className="title-3 mt-8 text-ink">{t.near.nearby}</h3>
          <p className="body-6 mt-2 flex items-start gap-2 text-ink">
            <Info weight="bold" className="mt-0.5 size-4 shrink-0" aria-hidden />
            {t.near.none}
          </p>
        </>
      )}

      <h3 className="title-3 mt-8 text-ink">
        {shown?.km != null && shown.km <= NEARBY_KM ? t.near.nearby : t.near.points}
      </h3>

      {!shown ? (
        <p className="body-6 mt-4 text-steel">{storesT.noResults}</p>
      ) : (
        <>
          <AnimatePresence mode="wait" initial={false}>
            <motion.button
              key={shown.store.id}
              type="button"
              role="radio"
              aria-checked={shown.store.id === value}
              aria-label={storeTitle(shown.store, lang)}
              aria-describedby="co-store-card"
              onClick={() => onChange(shown.store.id)}
              initial={reduce ? { opacity: 0 } : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3, ease: EASE }}
              className={`mt-4 block w-full rounded-2xl bg-white p-6 text-left transition-[box-shadow] duration-300 sm:px-8 ${
                shown.store.id === value
                  ? "ring-2 ring-ink"
                  : error
                    ? "ring-1 ring-brand"
                    : "ring-1 ring-hairline-strong hover:ring-ink/40"
              }`}
            >
              <span id="co-store-card" className="block">
                <span className="flex items-baseline justify-between gap-4">
                  <span className="title-3 font-bold text-ink">{storeTitle(shown.store, lang)}</span>
                  {shown.km !== null && (
                    <span className="title-3 shrink-0 font-bold text-ink">
                      {t.near.km.replace("{n}", formatKm(shown.km))}
                    </span>
                  )}
                </span>
                <span className="body-3 mt-1 block text-steel">{shown.store.address[lang] || storesT.noAddress}</span>
                {shown.store.hours && (
                  <>
                    <span className="title-3 mt-4 block font-bold text-ink">{t.near.hours}</span>
                    <span className="body-3 mt-1 block text-steel">{shown.store.hours}</span>
                  </>
                )}
                <span className="body-3 mt-1 block text-open">
                  {status && <span className={status.open ? "" : "text-steel"}>{status.label} · </span>}
                  {t.near.free}
                </span>
              </span>
            </motion.button>
          </AnimatePresence>

          <nav aria-label={t.store} className="mt-4 grid grid-cols-3 items-center">
            <PagerButton dir="prev" label={t.near.prev} disabled={index === 0} onClick={() => go(index - 1)} />
            <p className="body-3 text-center text-ink" aria-live="polite">
              {t.near.pageOf.replace("{n}", String(index + 1)).replace("{total}", String(rows.length))}
            </p>
            <PagerButton
              dir="next"
              label={t.near.next}
              disabled={index >= rows.length - 1}
              onClick={() => go(index + 1)}
            />
          </nav>
        </>
      )}
    </div>
  );
}

function PagerButton({
  dir,
  label,
  disabled,
  onClick,
}: {
  dir: "prev" | "next";
  label: string;
  disabled: boolean;
  onClick: () => void;
}) {
  const Icon = dir === "prev" ? CaretLeft : CaretRight;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`body-3 flex items-center gap-1 rounded-sm py-2 transition-colors duration-300 disabled:cursor-default disabled:text-steel/60 ${
        dir === "next" ? "flex-row-reverse justify-self-end" : "justify-self-start"
      } text-ink enabled:hover:text-ink-soft`}
    >
      <Icon weight="bold" className="size-4" aria-hidden />
      <span className="underline underline-offset-4">{label}</span>
    </button>
  );
}
