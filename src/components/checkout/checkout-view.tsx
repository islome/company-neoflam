"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { CheckCircle, Storefront, Truck } from "@phosphor-icons/react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/uz";
import type { Product } from "@/data/catalog";
import type { Store } from "@/config/site";
import { deviceId, shop, useShop } from "@/lib/shop-store";
import { formatPrice } from "@/lib/catalog/format-price";
import { sellable } from "@/lib/catalog/lid";
import { sizeLabel } from "@/lib/catalog/variant-label";
import { ProductImage } from "@/components/ui/product-image";
import { GiftLine, OfferPrice } from "@/components/offers/offer-bits";
import {
  type Draft,
  type FieldKey,
  type Method,
  type PayMethod,
  type RegionId,
  applyCodes,
  formatPhone,
  loadDraft,
  phoneDigits,
  saveDraft,
  validate,
} from "@/lib/checkout-draft";
import { SelectField, TextField } from "./fields";
import { DistrictField } from "./district-field";
import { AddressDialog, addressLines } from "./address-dialog";
import { PaymentForm, PaymentSummary } from "./payment-step";
import { Fireworks } from "./fireworks";
import { StepHeader } from "./step-header";
import { PickupStores } from "./pickup-stores";
import { DeliverySummary, ReviewStep } from "./review-step";
import { placeOrder } from "@/app/[lang]/checkout/actions";
import { EmptyBox } from "@/components/ui/empty-box";

const EASE = [0.22, 1, 0.36, 1] as const;

type Props = {
  products: Product[];
  stores: Store[];
  lang: Locale;
  t: Dictionary["checkout"];
  shopT: Dictionary["shop"];
  catalog: Dictionary["catalog"];
  detail: Dictionary["detail"];
  storesT: Dictionary["stores"];
};

export function CheckoutView(props: Props) {
  const { products, lang, shopT, catalog, detail } = props;
  const { ready, bag, pickup } = useShop();
  const [placed, setPlaced] = useState<Placed | null>(null);

  const bySlug = sellable(products, detail);
  const lines = bag.flatMap((item) => {
    const product = bySlug.get(item.slug);
    return product ? [{ item, product }] : [];
  });

  if (!ready) return <CheckoutSkeleton />;
  if (placed) return <OrderPlaced placed={placed} lang={lang} t={props.t} />;

  if (lines.length === 0)
    return (
      <div className="mx-auto max-w-5xl px-4 pt-8 pb-24 sm:px-6">
        <h1 className="heading-5 text-ink">{props.t.title}</h1>
        <div className="mt-8 flex flex-col items-center gap-3 px-6 py-10 text-center">
          <EmptyBox className="size-35 sm:size-40" />
          <p className="body-3 text-ink">{shopT.emptyBag}</p>
          <Link
            href={`/${lang}/products`}
            className="button-sm mt-2 rounded-full bg-ink px-4 py-2 text-white transition-transform duration-300 active:scale-[0.98]"
          >
            {shopT.browse}
          </Link>
        </div>
      </div>
    );

  return (
    <CheckoutForm {...props} lines={lines} pickup={pickup} catalog={catalog} detail={detail} onPlaced={setPlaced} />
  );
}

type Placed = { number: number; phone: string; payment: PayMethod; payUrl?: string };

/** Thank-you screen after the order is saved. The bag is already empty by now. */
function OrderPlaced({ placed, lang, t }: { placed: Placed; lang: Locale; t: Dictionary["checkout"] }) {
  useEffect(() => {
    window.scrollTo({ top: 0 });
    document.getElementById("co-placed-title")?.focus({ preventScroll: true });
    // Payme: a moment to see the order number, then on to Payme's page to pay.
    if (!placed.payUrl) return;
    const go = window.setTimeout(() => window.location.assign(placed.payUrl!), 1500);
    return () => window.clearTimeout(go);
  }, [placed.payUrl]);
  return (
    <div className="mx-auto max-w-xl px-4 pt-16 pb-24 text-center sm:px-6">
      {/* Paying online: the fireworks wait for the payment result page. */}
      {!placed.payUrl && <Fireworks order={placed.number} />}
      <CheckCircle weight="fill" className="mx-auto size-16 text-open" aria-hidden />
      <h1 id="co-placed-title" tabIndex={-1} className="heading-4 mt-6 text-ink outline-none">
        {placed.payUrl ? t.place.payTitle : t.place.doneTitle}
      </h1>
      <div className="mt-8 rounded-2xl bg-mist p-6">
        <p className="title-4 text-steel">{t.place.number}</p>
        <p className="heading-3 mt-1 text-ink">№ {placed.number}</p>
      </div>
      {placed.payUrl ? (
        <>
          <p className="body-3 mt-6 text-ink" role="status">
            {t.place.toPay.replace("{method}", t.payMethods[placed.payment])}
          </p>
          <a
            href={placed.payUrl}
            className="button-md mt-6 inline-flex rounded-full bg-ink px-8 py-4 text-white transition-[background-color,transform] duration-300 hover:bg-ink/85 active:scale-[0.98]"
          >
            {t.place.payNow.replace("{method}", t.payMethods[placed.payment])}
          </a>
        </>
      ) : (
        <>
          <p className="body-3 mt-6 text-ink">{t.place.call.replace("{phone}", `+998 ${formatPhone(placed.phone)}`)}</p>
          {placed.payment !== "cash" && (
            <p className="body-6 mt-2 text-steel">{t.place.payLater.replace("{method}", t.payMethods[placed.payment])}</p>
          )}
        </>
      )}
      <Link
        href={`/${lang}/products`}
        className="button-md mt-10 inline-flex rounded-full bg-ink px-8 py-4 text-white transition-[background-color,transform] duration-300 hover:bg-ink/85 active:scale-[0.98]"
      >
        {t.place.shop}
      </Link>
    </div>
  );
}

type Line = { item: ReturnType<typeof useShop>["bag"][number]; product: Product };

function CheckoutForm({
  stores,
  lang,
  t,
  shopT,
  catalog,
  detail,
  storesT,
  lines,
  pickup,
  onPlaced,
}: Props & { lines: Line[]; pickup: string | null; onPlaced: (p: Placed) => void }) {
  // Mounted only after the bag has loaded in the browser, so reading localStorage here is safe.
  const [draft, setDraft] = useState<Draft>(loadDraft);
  const [touched, setTouched] = useState<Set<FieldKey>>(() => new Set());
  const [attempted, setAttempted] = useState(false);
  const [confirming, setConfirming] = useState(false);
  // Set when the customer picks "Pick up" here, so the store list may ask for their location right away.
  const [locateNow, setLocateNow] = useState(false);
  const reduce = useReducedMotion();

  useEffect(() => saveDraft(draft), [draft]);

  const store = stores.find((s) => s.id === pickup) ?? null;
  const errors = validate(draft, store?.id ?? null);
  const complete = Object.keys(errors).length === 0;
  const errorFor = (k: FieldKey) =>
    (attempted || touched.has(k)) && errors[k] ? t.errors[errors[k]!] : undefined;

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }));
  const blur = (k: FieldKey) => () => setTouched((s) => (s.has(k) ? s : new Set(s).add(k)));
  const text = (k: Exclude<FieldKey, "store" | "phone" | "region">) => ({
    id: `co-${k}`,
    name: k,
    value: draft[k],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => set(k, e.target.value),
    onBlur: blur(k),
    error: errorFor(k),
  });

  const chooseMethod = (m: Method) => {
    if (m === "pickup" && draft.method !== "pickup") setLocateNow(true);
    set("method", m);
    setAttempted(false);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!complete) {
      setAttempted(true);
      const first = Object.keys(errors)[0] as FieldKey;
      const el =
        first === "store"
          ? document.getElementById("co-store")
          : (document.getElementById(`co-${first}`) as HTMLElement | null);
      el?.focus({ preventScroll: true });
      el?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
      return;
    }
    // A typo in a home address sends the courier to the wrong door, so delivery asks for a second look.
    if (draft.method === "ship") setConfirming(true);
    else finishStep("done", "co-step-delivery");
  };

  /** Close a step, bring its new summary into view and move focus to the step that opens next. */
  const finishStep = (key: "done" | "paymentDone", sectionId: string) => {
    setDraft((d) => ({ ...d, [key]: true }));
    const next = key === "done" && !draft.paymentDone ? "co-step-payment" : "co-step-review";
    requestAnimationFrame(() => {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
      document.getElementById(next)?.focus({ preventScroll: true });
    });
  };
  const active = !draft.done ? "delivery" : !draft.paymentDone ? "payment" : "review";

  const [placing, startPlacing] = useTransition();
  const [placeError, setPlaceError] = useState<string>();
  const place = (agreed: boolean) =>
    startPlacing(async () => {
      setPlaceError(undefined);
      try {
        const res = await placeOrder({ lang, draft, bag: lines.map((l) => l.item), pickup, device: deviceId(), agreed });
        if (!res.ok) return setPlaceError(t.place.errors[res.error]);
        // Keep the contact and address for next time, but start the steps and codes fresh.
        saveDraft({ ...draft, done: false, paymentDone: false, payment: "", voucher: null, promo: null });
        onPlaced({ number: res.number, phone: draft.phone, payment: draft.payment as PayMethod, payUrl: res.payUrl });
        shop.clearBag();
      } catch {
        setPlaceError(t.place.errors.failed);
      }
    });

  const priced = lines.filter((l) => l.product.price !== null);
  const subtotal = priced.reduce((n, l) => n + l.product.price! * l.item.qty, 0);
  const allPriced = priced.length === lines.length;
  const money = (n: number) => (allPriced ? formatPrice(n, catalog) : catalog.priceSoon);
  const { promoOff, voucherOff, total } = applyCodes(subtotal, draft.promo, draft.voucher);

  const fade = reduce
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } }
    : { initial: { opacity: 0, y: 16 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: -8 } };

  return (
    <div className="pt-8 pb-24">
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        <h1 className="heading-4 text-center text-ink">{t.title}</h1>

        <div className="mt-12 grid gap-12 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div>
            {/* Step 1: delivery or pickup */}
            <section aria-labelledby="co-step-delivery" className="pb-12">
              <StepHeader
                id="co-step-delivery"
                title={t.deliveryOptions}
                state={draft.done ? "done" : "active"}
                editLabel={t.edit}
                onEdit={() => set("done", false)}
              />

              <AnimatePresence mode="wait" initial={false}>
                {draft.done ? (
                  <motion.div key="summary" {...fade} transition={{ duration: 0.4, ease: EASE }}>
                    <DeliverySummary draft={draft} store={store} lang={lang} t={t} storesT={storesT} />
                  </motion.div>
                ) : (
                  <motion.form
                    key="form"
                    {...fade}
                    transition={{ duration: 0.4, ease: EASE }}
                    onSubmit={submit}
                    noValidate
                    className="mt-6"
                  >
                    <div role="radiogroup" aria-label={t.deliveryOptions} className="grid grid-cols-2 gap-3">
                      {(["ship", "pickup"] as const).map((m) => {
                        const active = draft.method === m;
                        const Icon = m === "ship" ? Truck : Storefront;
                        return (
                          <button
                            key={m}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => chooseMethod(m)}
                            className={`flex flex-col items-center justify-center gap-1 rounded-2xl bg-white px-3 py-4 text-center transition-[box-shadow,transform] duration-300 active:scale-[0.98] sm:flex-row sm:gap-3 ${
                              active ? "ring-2 ring-ink" : "ring-1 ring-hairline-strong hover:ring-ink/40"
                            }`}
                          >
                            <Icon weight={active ? "fill" : "regular"} className="size-6 shrink-0 text-ink" />
                            <span className="flex flex-col sm:items-start">
                              <span className="title-3 text-ink">{t.methods[m].label}</span>
                              <span className="caption-5 text-steel">{t.methods[m].hint}</span>
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    <AnimatePresence mode="wait" initial={false}>
                      <motion.div
                        key={draft.method}
                        {...fade}
                        transition={{ duration: 0.4, ease: EASE }}
                        className="flex flex-col gap-12 pt-12"
                      >
                        {draft.method === "pickup" && (
                          <fieldset>
                            <legend className="title-2 text-ink">{t.store}</legend>
                            <div id="co-store" tabIndex={-1} className="mt-4 outline-none">
                              <PickupStores
                                stores={stores}
                                value={pickup}
                                onChange={shop.setPickup}
                                lang={lang}
                                t={t}
                                storesT={storesT}
                                error={errorFor("store")}
                                locateNow={locateNow}
                              />
                            </div>
                          </fieldset>
                        )}

                        <fieldset>
                          <legend className="title-2 text-ink">{t.contact}</legend>
                          <div className="mt-4 grid gap-3 sm:grid-cols-2">
                            <TextField label={t.fields.firstName} autoComplete="given-name" {...text("firstName")} />
                            <TextField label={t.fields.lastName} autoComplete="family-name" {...text("lastName")} />
                            <TextField
                              id="co-phone"
                              name="phone"
                              label={t.fields.phone}
                              prefix="+998"
                              type="tel"
                              inputMode="tel"
                              autoComplete="tel-national"
                              placeholder="90 123 45 67"
                              value={formatPhone(draft.phone)}
                              onChange={(e) => set("phone", phoneDigits(e.target.value))}
                              onBlur={blur("phone")}
                              error={errorFor("phone")}
                              hint={t.hints.phone}
                            />
                            <TextField
                              label={t.fields.email}
                              type="email"
                              inputMode="email"
                              autoComplete="email"
                              hint={t.hints.email}
                              {...text("email")}
                            />
                          </div>
                        </fieldset>

                        {draft.method === "ship" && (
                          <fieldset>
                            <legend className="title-2 text-ink">{t.address}</legend>
                            <div className="mt-4 grid gap-3 sm:grid-cols-2">
                              <SelectField
                                id="co-region"
                                name="region"
                                label={t.fields.region}
                                autoComplete="address-level1"
                                value={draft.region}
                                onChange={(e) =>
                                  // A new region has different districts, so the old choice no longer applies.
                                  setDraft((d) => ({ ...d, region: e.target.value as RegionId, city: "" }))
                                }
                                onBlur={blur("region")}
                                error={errorFor("region")}
                              >
                                <option value="" disabled>
                                  {t.choose}
                                </option>
                                {(Object.keys(t.regions) as RegionId[]).map((r) => (
                                  <option key={r} value={r}>
                                    {t.regions[r]}
                                  </option>
                                ))}
                              </SelectField>
                              <DistrictField
                                key={draft.region}
                                region={draft.region}
                                value={draft.city}
                                lang={lang}
                                t={t}
                                error={errorFor("city")}
                                onChange={(v) => set("city", v)}
                                onBlur={blur("city")}
                              />
                              <TextField label={t.fields.street} autoComplete="address-line1" {...text("street")} />
                              <TextField label={t.fields.house} maxLength={20} {...text("house")} />
                              <TextField
                                label={t.fields.apartment}
                                autoComplete="address-line2"
                                hint={t.hints.apartment}
                                className="sm:col-span-2"
                                {...text("apartment")}
                              />
                              <TextField
                                label={t.fields.note}
                                optional={t.optional}
                                className="sm:col-span-2"
                                maxLength={200}
                                {...text("note")}
                              />
                            </div>
                          </fieldset>
                        )}
                      </motion.div>
                    </AnimatePresence>

                    <div className="mt-12 flex flex-col items-end gap-3">
                      {attempted && !complete && (
                        <p role="alert" className="caption-5 text-brand">
                          {t.errors.summary}
                        </p>
                      )}
                      <button
                        type="submit"
                        aria-disabled={!complete}
                        className={`button-md w-full rounded-full px-8 py-4 transition-[background-color,color,transform] duration-300 active:scale-[0.98] sm:w-auto ${
                          complete ? "bg-ink text-white hover:bg-ink/85" : "bg-mist text-ink/40 hover:bg-line"
                        }`}
                      >
                        {t.continue}
                      </button>
                    </div>
                  </motion.form>
                )}
              </AnimatePresence>
            </section>

            {/* Step 2: payment method, gift voucher and promo code */}
            <section aria-labelledby="co-step-payment" className="border-t border-hairline py-8">
              <StepHeader
                id="co-step-payment"
                title={t.payment}
                state={active === "payment" ? "active" : draft.paymentDone && draft.done ? "done" : "waiting"}
                editLabel={t.edit}
                onEdit={() => set("paymentDone", false)}
              />
              <AnimatePresence mode="wait" initial={false}>
                {active === "payment" ? (
                  <motion.div key="form" {...fade} transition={{ duration: 0.4, ease: EASE }}>
                    <PaymentForm
                      draft={draft}
                      setDraft={setDraft}
                      t={t}
                      catalog={catalog}
                      onDone={() => finishStep("paymentDone", "co-step-payment")}
                    />
                  </motion.div>
                ) : draft.paymentDone && draft.done ? (
                  <motion.div key="summary" {...fade} transition={{ duration: 0.4, ease: EASE }}>
                    <PaymentSummary draft={draft} t={t} catalog={catalog} />
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </section>

            {/* Step 3: order review, with the pickup store on a map */}
            <section aria-labelledby="co-step-review" className="border-y border-hairline py-8">
              <StepHeader id="co-step-review" title={t.review} state={active === "review" ? "active" : "waiting"} />
              <AnimatePresence initial={false}>
                {active === "review" && (
                  <motion.div {...fade} transition={{ duration: 0.4, ease: EASE }}>
                    <ReviewStep
                      draft={draft}
                      store={store}
                      lang={lang}
                      t={t}
                      storesT={storesT}
                      catalog={catalog}
                      total={money(total)}
                      totalLabel={shopT.total}
                      onEditDelivery={() => set("done", false)}
                      onEditPayment={() => set("paymentDone", false)}
                      onPlace={place}
                      placing={placing}
                      placeError={placeError}
                    />
                  </motion.div>
                )}
              </AnimatePresence>
            </section>
          </div>

          <aside aria-labelledby="co-bag-title" className="self-start lg:sticky lg:top-8">
            <div className="flex items-baseline justify-between gap-4">
              <h2 id="co-bag-title" className="heading-5 text-ink">
                {t.inBag}
              </h2>
              <Link href={`/${lang}/bag`} className="title-4 rounded-sm text-ink underline underline-offset-4">
                {t.edit}
              </Link>
            </div>

            <dl className="body-6 mt-6 flex flex-col gap-3 text-ink">
              <div className="flex justify-between gap-4">
                <dt>{shopT.subtotal}</dt>
                <dd>{money(subtotal)}</dd>
              </div>
              {draft.promo && (
                <div className="flex justify-between gap-4 text-open">
                  <dt>
                    {t.discount} · {draft.promo.code}
                  </dt>
                  <dd>−{money(promoOff)}</dd>
                </div>
              )}
              {draft.voucher && (
                <div className="flex justify-between gap-4 text-open">
                  <dt>{t.voucherLine}</dt>
                  <dd>−{money(voucherOff)}</dd>
                </div>
              )}
              <div className="flex justify-between gap-4">
                <dt>{shopT.delivery}</dt>
                <dd className="text-right">{draft.method === "pickup" ? t.free : t.shippingLater}</dd>
              </div>
              <div className="title-3 flex justify-between gap-4 border-y border-hairline py-4">
                <dt>{shopT.total}</dt>
                <dd>{money(total)}</dd>
              </div>
            </dl>

            <ul className="mt-6 flex flex-col gap-6">
              {lines.map(({ item, product }) => {
                const variant = item.variant === null ? null : (product.variants?.[item.variant] ?? null);
                const color =
                  item.color && item.color in catalog.colors
                    ? catalog.colors[item.color as keyof typeof catalog.colors]
                    : null;
                return (
                  <li key={item.id} className="flex gap-4">
                    <div className="relative size-24 shrink-0 overflow-hidden rounded-md bg-mist">
                      <ProductImage src={product.image} alt={product.name} fill sizes="96px" className="object-cover" />
                    </div>
                    <div className="body-6 min-w-0 text-steel">
                      <p className="title-4 text-ink">{product.name}</p>
                      <p>{catalog.categories[product.category]}</p>
                      {variant && (
                        <p>
                          {detail.variantTypes[variant.type]} {sizeLabel(variant, detail)}
                        </p>
                      )}
                      {color && (
                        <p>
                          {detail.color}: {color}
                        </p>
                      )}
                      <p>{t.qty.replace("{n}", String(item.qty))}</p>
                      <p className="title-4 mt-1 text-ink">
                        <OfferPrice product={product} t={catalog} qty={item.qty} />
                      </p>
                      <GiftLine offer={product.offer} qty={item.qty} t={catalog} lang={lang} />
                    </div>
                  </li>
                );
              })}
            </ul>
          </aside>
        </div>
      </div>

      <AnimatePresence>
        {confirming && (
          <AddressDialog
            lines={addressLines(draft, t, lang)}
            name={`${draft.firstName.trim()} ${draft.lastName.trim()}`}
            phone={draft.phone}
            t={t}
            closeLabel={shopT.close}
            onEdit={() => {
              setConfirming(false);
              requestAnimationFrame(() => document.getElementById("co-street")?.focus());
            }}
            onClose={() => setConfirming(false)}
            onConfirm={() => {
              setConfirming(false);
              finishStep("done", "co-step-delivery");
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function CheckoutSkeleton() {
  const block = "animate-pulse rounded-lg bg-mist";
  return (
    <div aria-busy="true" className="mx-auto max-w-5xl px-4 pt-8 pb-24 sm:px-6">
      <div className={`${block} mx-auto h-9 w-48`} />
      <div className="mt-12 grid gap-12 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex flex-col gap-6">
          <div className={`${block} h-8 w-56`} />
          <div className="grid grid-cols-2 gap-3">
            <div className={`${block} h-20 rounded-2xl`} />
            <div className={`${block} h-20 rounded-2xl`} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className={`${block} h-14 rounded-xl`} />
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-3">
          <div className={`${block} h-8 w-40`} />
          <div className={`${block} h-24 w-full`} />
          <div className="flex gap-4">
            <div className={`${block} size-24`} />
            <div className="flex flex-1 flex-col gap-2">
              <div className={`${block} h-5 w-32`} />
              <div className={`${block} h-4 w-24`} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
