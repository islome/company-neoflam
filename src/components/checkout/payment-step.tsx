"use client";

import { useState, useTransition, type Dispatch, type SetStateAction } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Image from "next/image";
import { Money, Ticket } from "@phosphor-icons/react";
import type { Dictionary } from "@/i18n/dictionaries/uz";
import { formatPrice } from "@/lib/catalog/format-price";
import { type AppliedCode, type Draft, type PayMethod, payMethods } from "@/lib/checkout-draft";
import { checkCode } from "@/app/[lang]/checkout/actions";
import { TextField } from "./fields";

const EASE = [0.22, 1, 0.36, 1] as const;

type T = Dictionary["checkout"];

export const payLabel = (m: PayMethod, d: Draft, t: T) =>
  m === "cash" && d.method === "pickup" ? t.payMethods.cashPickup : t.payMethods[m];

/** Logo files in public/payment-icons, trimmed to the artwork (height 112px including a small margin). */
const LOGOS: Record<Exclude<PayMethod, "cash">, { src: string; width: number; alt: string }> = {
  applepay: { src: "/payment-icons/applepay.png", width: 166, alt: "Apple Pay" },
  googlepay: { src: "/payment-icons/googlepay.png", width: 257, alt: "Google Pay" },
  payme: { src: "/payment-icons/payme.png", width: 311, alt: "Payme" },
  click: { src: "/payment-icons/click.png", width: 254, alt: "Click" },
};

/** Logo next to each payment method, in a fixed-width slot so the method names line up. */
function PayBadge({ method }: { method: PayMethod }) {
  return (
    <span className="flex h-8 w-18 shrink-0 items-center" aria-hidden>
      {method === "cash" ? (
        <Money weight="duotone" className="size-7 text-open" />
      ) : (
        <Image
          src={LOGOS[method].src}
          alt=""
          width={LOGOS[method].width}
          height={112}
          className="h-7 w-auto max-w-full object-contain"
        />
      )}
    </span>
  );
}

export function PaymentForm({
  draft,
  setDraft,
  t,
  catalog,
  onDone,
}: {
  draft: Draft;
  setDraft: Dispatch<SetStateAction<Draft>>;
  t: T;
  catalog: Dictionary["catalog"];
  onDone: () => void;
}) {
  const [attempted, setAttempted] = useState(false);
  const missing = !draft.payment;

  return (
    <form
      noValidate
      className="mt-6 flex flex-col gap-8"
      onSubmit={(e) => {
        e.preventDefault();
        if (missing) {
          setAttempted(true);
          document.querySelector<HTMLInputElement>('input[name="co-payment"]')?.focus();
          return;
        }
        onDone();
      }}
    >
      <Codes draft={draft} setDraft={setDraft} t={t} catalog={catalog} />

      <fieldset aria-describedby={attempted && missing ? "co-payment-msg" : undefined}>
        <legend className="title-2 text-ink">{t.paymentMethod}</legend>
        {attempted && missing && (
          <p id="co-payment-msg" role="alert" className="caption-5 mt-1 text-brand">
            {t.errors.payment}
          </p>
        )}
        <div className="mt-2 flex flex-col">
          {payMethods.map((m) => {
            const active = draft.payment === m;
            return (
              <label
                key={m}
                className="flex cursor-pointer items-center gap-4 rounded-2xl px-2 py-3 transition-[background-color,transform] duration-300 hover:bg-mist active:scale-[0.99] has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-brand"
              >
                <input
                  type="radio"
                  name="co-payment"
                  value={m}
                  checked={active}
                  onChange={() => setDraft((d) => ({ ...d, payment: m }))}
                  className="sr-only"
                />
                <span
                  aria-hidden
                  className={`flex size-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors duration-300 ${
                    active ? "border-ink" : attempted && missing ? "border-brand" : "border-hairline-strong"
                  }`}
                >
                  <span
                    className={`size-2.5 rounded-full bg-ink transition-transform duration-300 ${active ? "scale-100" : "scale-0"}`}
                  />
                </span>
                <PayBadge method={m} />
                <span className="title-3 text-ink">{payLabel(m, draft, t)}</span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <div className="flex justify-end">
        <button
          type="submit"
          aria-disabled={missing}
          className={`button-md w-full rounded-full px-8 py-4 transition-[background-color,color,transform] duration-300 active:scale-[0.98] sm:w-auto ${
            missing ? "bg-mist text-ink/40 hover:bg-line" : "bg-ink text-white hover:bg-ink/85"
          }`}
        >
          {t.continueReview}
        </button>
      </div>
    </form>
  );
}

/** Collapsible "Have a gift voucher or promo code?" box with a round + toggle. */
function Codes({
  draft,
  setDraft,
  t,
  catalog,
}: {
  draft: Draft;
  setDraft: Dispatch<SetStateAction<Draft>>;
  t: T;
  catalog: Dictionary["catalog"];
}) {
  const [open, setOpen] = useState(!!(draft.voucher || draft.promo));
  const reduce = useReducedMotion();

  return (
    <div className="rounded-3xl bg-mist p-2">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls="co-codes"
        className="group flex w-full items-center gap-3 rounded-2xl p-2 text-left transition-colors duration-300 hover:bg-white/60"
      >
        <span className="relative flex size-8 shrink-0 items-center justify-center rounded-full bg-white text-ink shadow-[0_1px_2px_rgba(20,20,20,0.08)] transition-transform duration-300 group-active:scale-95">
          {/* A plus whose upright bar folds away into a minus. */}
          <span className="absolute h-0.5 w-3 rounded-full bg-ink" />
          <span
            className={`absolute h-3 w-0.5 rounded-full bg-ink transition-transform duration-500 ${open ? "scale-y-0 rotate-90" : ""}`}
          />
        </span>
        <span className="title-3 text-ink">{t.codes.toggle}</span>
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id="co-codes"
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4, ease: EASE }}
            className="flex flex-col gap-4 px-2 pt-2 pb-2"
          >
            <CodeRow
              kind="voucher"
              label={t.codes.voucher}
              note={t.codes.voucherNote}
              applied={draft.voucher}
              t={t}
              catalog={catalog}
              onChange={(c) => setDraft((d) => ({ ...d, voucher: c }))}
            />
            <CodeRow
              kind="promo"
              label={t.codes.promo}
              note={t.codes.promoNote}
              applied={draft.promo}
              t={t}
              catalog={catalog}
              onChange={(c) => setDraft((d) => ({ ...d, promo: c }))}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function CodeRow({
  kind,
  label,
  note,
  applied,
  t,
  catalog,
  onChange,
}: {
  kind: AppliedCode["kind"];
  label: string;
  note: string;
  applied: AppliedCode | null;
  t: T;
  catalog: Dictionary["catalog"];
  onChange: (c: AppliedCode | null) => void;
}) {
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [pending, start] = useTransition();
  const id = `co-code-${kind}`;

  const apply = () => {
    if (pending) return;
    if (!value.trim()) return setError(t.errors.codeEmpty);
    start(async () => {
      try {
        const found = await checkCode(kind, value);
        if (!found) return setError(t.errors.codeNotFound);
        setError(undefined);
        setValue("");
        onChange(found);
      } catch {
        setError(t.errors.codeFailed);
      }
    });
  };

  if (applied)
    return (
      <div className="flex items-center gap-3 rounded-2xl bg-white p-4">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-open/10 text-open">
          <Ticket weight="duotone" className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="title-4 text-ink">{t.codes.applied.replace("{code}", applied.code)}</p>
          <p className="body-6 text-open">
            {applied.kind === "promo" ? `−${applied.percent}%` : `−${formatPrice(applied.amount, catalog)}`}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onChange(null)}
          className="title-4 rounded-sm text-ink underline underline-offset-4 transition-colors duration-300 hover:text-ink-soft"
        >
          {t.codes.remove}
        </button>
      </div>
    );

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-start gap-2">
        <TextField
          id={id}
          label={label}
          optional=""
          className="min-w-0 flex-1"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={64}
          value={value}
          error={error}
          hint={note}
          onChange={(e) => {
            setValue(e.target.value);
            if (error) setError(undefined);
          }}
          onKeyDown={(e) => {
            // Enter applies the code instead of submitting the payment step.
            if (e.key === "Enter") {
              e.preventDefault();
              apply();
            }
          }}
        />
        <button
          type="button"
          onClick={apply}
          aria-busy={pending}
          aria-describedby={`${id}-msg`}
          className={`button-sm h-14 shrink-0 rounded-full border px-6 transition-[border-color,color,transform] duration-300 active:scale-[0.98] ${
            value.trim() ? "border-ink text-ink hover:bg-white" : "border-hairline-strong text-steel"
          } ${pending ? "animate-pulse" : ""}`}
        >
          {t.codes.apply}
        </button>
      </div>
    </div>
  );
}

export function PaymentSummary({ draft, t, catalog }: { draft: Draft; t: T; catalog: Dictionary["catalog"] }) {
  if (!draft.payment) return null;
  const codes = [draft.voucher, draft.promo].filter((c): c is AppliedCode => c !== null);
  return (
    <div className="mt-6 grid gap-6 sm:grid-cols-2">
      <div>
        <p className="title-4 text-steel">{t.payWith}</p>
        <p className="title-3 mt-2 flex items-center gap-3 text-ink">
          <PayBadge method={draft.payment} />
          {payLabel(draft.payment, draft, t)}
        </p>
      </div>
      {codes.length > 0 && (
        <div>
          <p className="title-4 text-steel">{t.discount}</p>
          <div className="body-6 mt-2 text-ink">
            {codes.map((c) => (
              <p key={c.kind}>
                {c.code}{" "}
                <span className="text-open">
                  {c.kind === "promo" ? `−${c.percent}%` : `−${formatPrice(c.amount, catalog)}`}
                </span>
              </p>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
