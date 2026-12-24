"use client";

import dynamic from "next/dynamic";
import { useState, type ReactNode } from "react";
import { ArrowUpRight, Clock, MapPin } from "@phosphor-icons/react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/uz";
import type { Store } from "@/config/site";
import { type Draft, formatPhone } from "@/lib/checkout-draft";
import { storeTitle } from "@/data/partners";
import { directionsLink } from "@/components/stores/store-links";
import { openStatus, useTashkentMinutes } from "@/components/stores/store-hours";
import { addressLines } from "./address-dialog";
import { PaymentSummary } from "./payment-step";

// MapLibre runs only in the browser; a map shaped placeholder holds the space while it loads.
const StoreMap = dynamic(() => import("@/components/stores/store-map").then((m) => m.StoreMap), {
  ssr: false,
  loading: () => <div className="h-full w-full animate-pulse bg-mist" />,
});

type T = Dictionary["checkout"];

/** Where the order goes (store or address) and who it's for. Used in the step 1 summary and in review. */
export function DeliverySummary({
  draft,
  store,
  lang,
  t,
  storesT,
}: {
  draft: Draft;
  store: Store | null;
  lang: Locale;
  t: T;
  storesT: Dictionary["stores"];
}) {
  const name = `${draft.firstName.trim()} ${draft.lastName.trim()}`;
  const contact = [`+998 ${formatPhone(draft.phone)}`, draft.email.trim()].filter(Boolean);
  const address = draft.method === "ship" ? addressLines(draft, t, lang) : [];

  return (
    <div className="mt-6 grid gap-6 sm:grid-cols-2">
      <div>
        <p className="title-4 text-steel">{draft.method === "ship" ? t.deliverTo : t.pickupFrom}</p>
        <div className="body-6 mt-2 text-ink">
          {draft.method === "pickup" && store ? (
            <>
              <p className="title-3">{storeTitle(store, lang)}</p>
              <p className="text-ink-soft">{store.address[lang] || storesT.noAddress}</p>
              {store.hours && <p className="text-ink-soft">{store.hours}</p>}
            </>
          ) : (
            address.map((line, i) => (
              <p key={i} className={i === 0 ? "" : "text-ink-soft"}>
                {line}
              </p>
            ))
          )}
        </div>
      </div>
      <div>
        <p className="title-4 text-steel">{t.contact}</p>
        <div className="body-6 mt-2 text-ink">
          <p>{name}</p>
          {contact.map((c) => (
            <p key={c} className="text-ink-soft">
              {c}
            </p>
          ))}
        </div>
      </div>
    </div>
  );
}

function Block({ title, edit, onEdit, children }: { title: string; edit: string; onEdit: () => void; children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-hairline p-6">
      <div className="flex items-baseline justify-between gap-4">
        <h3 className="title-2 text-ink">{title}</h3>
        <button
          type="button"
          onClick={onEdit}
          aria-label={`${edit}: ${title}`}
          className="title-4 rounded-sm text-ink underline underline-offset-4 transition-colors duration-300 hover:text-ink-soft"
        >
          {edit}
        </button>
      </div>
      {children}
    </div>
  );
}

/** Step 3: everything the customer chose, one block per step with its own Edit link, and the pickup store on a map. */
export function ReviewStep({
  draft,
  store,
  lang,
  t,
  storesT,
  catalog,
  total,
  totalLabel,
  onEditDelivery,
  onEditPayment,
  onPlace,
  placing,
  placeError,
}: {
  draft: Draft;
  store: Store | null;
  lang: Locale;
  t: T;
  storesT: Dictionary["stores"];
  catalog: Dictionary["catalog"];
  total: string;
  totalLabel: string;
  onEditDelivery: () => void;
  onEditPayment: () => void;
  onPlace: (agreed: boolean) => void;
  placing: boolean;
  placeError?: string;
}) {
  const now = useTashkentMinutes();
  const pickup = draft.method === "pickup" && store;
  const [agreed, setAgreed] = useState(false);
  const [tried, setTried] = useState(false);
  const [before, after] = t.place.agree.split("{offer}");
  const [middle, end] = after.split("{policy}");
  const docLink = (href: string, label: string) => (
    <a href={href} target="_blank" rel="noopener" className="rounded-sm text-ink underline underline-offset-4">
      {label}
    </a>
  );

  return (
    <div className="mt-6 flex flex-col gap-4">
      {pickup && (
        <div className="overflow-hidden rounded-2xl border border-hairline">
          <div className="h-64 sm:h-80">
            {store.lat !== null && store.lng !== null ? (
              <StoreMap
                pins={[{ id: store.id, lat: store.lat, lng: store.lng, label: storeTitle(store, lang) }]}
                selected={store.id}
                onSelect={() => {}}
                label={storesT.mapLabel}
                gestures={storesT.gestures}
                flat
                focusSelected
              />
            ) : (
              <div className="body-6 flex h-full items-center justify-center bg-mist text-steel">{storesT.noPin}</div>
            )}
          </div>
          <StoreDetails store={store} lang={lang} t={t} storesT={storesT} now={now} />
        </div>
      )}

      <Block title={t.deliveryOptions} edit={t.edit} onEdit={onEditDelivery}>
        <DeliverySummary draft={draft} store={store} lang={lang} t={t} storesT={storesT} />
      </Block>

      <Block title={t.payment} edit={t.edit} onEdit={onEditPayment}>
        <PaymentSummary draft={draft} t={t} catalog={catalog} />
      </Block>

      <div className="title-2 flex justify-between gap-4 px-6 py-2 text-ink">
        <span>{totalLabel}</span>
        <span>{total}</span>
      </div>

      <div className="flex flex-col items-end gap-3">
        <label className="body-6 flex w-full cursor-pointer items-start gap-3 rounded-2xl border border-hairline p-4 text-ink-soft">
          <input
            type="checkbox"
            checked={agreed}
            onChange={(e) => setAgreed(e.target.checked)}
            aria-invalid={tried && !agreed}
            aria-describedby={tried && !agreed ? "co-agree-error" : undefined}
            className="mt-1 size-4 shrink-0 accent-[#141414]"
          />
          <span>
            {before}
            {docLink(`/${lang}/terms`, t.place.offerLink)}
            {middle}
            {docLink(`/${lang}/data-policy`, t.place.policyLink)}
            {end}
          </span>
        </label>
        {tried && !agreed && (
          <p id="co-agree-error" role="alert" className="body-6 w-full text-brand">
            {t.place.errors.terms}
          </p>
        )}
        {placeError && (
          <p role="alert" className="body-6 w-full rounded-2xl border border-brand/30 bg-brand/5 p-4 text-brand">
            {placeError}
          </p>
        )}
        <button
          type="button"
          onClick={() => {
            setTried(true);
            if (agreed) onPlace(true);
          }}
          disabled={placing}
          aria-busy={placing}
          className={`button-md w-full rounded-full px-8 py-4 text-white transition-[background-color,transform] duration-300 active:scale-[0.98] sm:w-auto ${
            placing ? "animate-pulse cursor-wait bg-ink/70" : "bg-ink hover:bg-ink/85"
          }`}
        >
          {placing ? t.place.placing : t.place.button}
        </button>
      </div>
    </div>
  );
}

function StoreDetails({
  store,
  lang,
  t,
  storesT,
  now,
}: {
  store: Store;
  lang: Locale;
  t: T;
  storesT: Dictionary["stores"];
  now: number | null;
}) {
  const status = openStatus(store.hours, now, storesT);
  const route = directionsLink(store);
  return (
    <div className="flex flex-col gap-4 p-6 sm:flex-row sm:items-end sm:justify-between">
      <div className="body-6 text-steel">
        <p className="title-2 text-ink">{storeTitle(store, lang)}</p>
        <p className="mt-1 flex items-start gap-2">
          <MapPin weight="duotone" className="mt-0.5 size-4 shrink-0" aria-hidden />
          {store.address[lang] || storesT.noAddress}
        </p>
        {store.hours && (
          <p className="mt-1 flex items-start gap-2">
            <Clock weight="duotone" className="mt-0.5 size-4 shrink-0" aria-label={storesT.hours} />
            <span>
              {store.hours}
              {status && (
                <span className={status.open ? "text-open" : ""}>
                  {" · "}
                  {status.label}, {status.next.toLocaleLowerCase()}
                </span>
              )}
            </span>
          </p>
        )}
        <p className="mt-1 text-open">{t.near.free}</p>
      </div>
      {route && (
        <a
          href={route}
          target="_blank"
          rel="noopener noreferrer"
          className="button-sm inline-flex shrink-0 items-center gap-2 self-start rounded-full border border-hairline-strong px-4 py-2 text-ink transition-colors duration-300 hover:border-ink sm:self-auto"
        >
          {storesT.directions}
          <ArrowUpRight weight="bold" className="size-4" aria-hidden />
        </a>
      )}
    </div>
  );
}
