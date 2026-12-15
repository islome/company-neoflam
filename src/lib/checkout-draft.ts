import type { Dictionary } from "@/i18n/dictionaries/uz";

/**
 * Checkout step 1 (delivery options), saved in this browser so a reload or a trip back to the bag
 * keeps what the customer typed. The pickup store itself lives in shop-store, shared with the bag page.
 */

export type Method = "ship" | "pickup";
export type PayMethod = "applepay" | "googlepay" | "payme" | "click" | "cash";
export const payMethods: PayMethod[] = ["applepay", "googlepay", "payme", "click", "cash"];

/** A gift voucher takes a fixed sum off; a promo code takes a percentage off the product subtotal. */
export type AppliedCode = { code: string; kind: "voucher"; amount: number } | { code: string; kind: "promo"; percent: number };
export type RegionId = keyof Dictionary["checkout"]["regions"];

export type Draft = {
  method: Method;
  firstName: string;
  lastName: string;
  /** The 9 digits after +998, no spaces. */
  phone: string;
  email: string;
  region: RegionId | "";
  city: string;
  street: string;
  house: string;
  apartment: string;
  note: string;
  /** Step 1 was saved (and the address confirmed) and the customer moved on to payment. */
  done: boolean;
  payment: PayMethod | "";
  voucher: AppliedCode | null;
  promo: AppliedCode | null;
  /** Step 2 was saved and the customer moved on to order review. */
  paymentDone: boolean;
};

export type FieldKey =
  | Exclude<keyof Draft, "method" | "done" | "payment" | "voucher" | "promo" | "paymentDone">
  | "store";

const KEY = "neoflam-checkout-v1";

export const emptyDraft: Draft = {
  method: "ship",
  firstName: "",
  lastName: "",
  phone: "",
  email: "",
  region: "",
  city: "",
  street: "",
  house: "",
  apartment: "",
  note: "",
  done: false,
  payment: "",
  voucher: null,
  promo: null,
  paymentDone: false,
};

export function loadDraft(): Draft {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return emptyDraft;
    const parsed = JSON.parse(raw) as Partial<Draft>;
    const out = { ...emptyDraft };
    for (const k of Object.keys(emptyDraft) as (keyof Draft)[]) {
      if (typeof parsed[k] === typeof emptyDraft[k]) (out as Record<string, unknown>)[k] = parsed[k];
    }
    if (out.method !== "ship" && out.method !== "pickup") out.method = "ship";
    if (!payMethods.includes(out.payment as PayMethod)) out.payment = "";
    out.voucher = isCode(parsed.voucher, "voucher") ? parsed.voucher : null;
    out.promo = isCode(parsed.promo, "promo") ? parsed.promo : null;
    return out;
  } catch {
    return emptyDraft;
  }
}

function isCode(v: unknown, kind: AppliedCode["kind"]): v is AppliedCode {
  if (!v || typeof v !== "object") return false;
  const c = v as Record<string, unknown>;
  return (
    c.kind === kind &&
    typeof c.code === "string" &&
    (kind === "voucher" ? typeof c.amount === "number" : typeof c.percent === "number")
  );
}

/** Subtotal after the promo percentage, then the voucher sum; never below zero. */
export function applyCodes(subtotal: number, promo: AppliedCode | null, voucher: AppliedCode | null) {
  const promoOff = promo?.kind === "promo" ? Math.round((subtotal * promo.percent) / 100) : 0;
  const voucherOff = voucher?.kind === "voucher" ? Math.min(voucher.amount, subtotal - promoOff) : 0;
  return { promoOff, voucherOff, total: subtotal - promoOff - voucherOff };
}

export function saveDraft(d: Draft) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(d));
  } catch {
    // Private mode or full storage: the form still works for this visit.
  }
}

/** "901234567" → "90 123 45 67". */
export function formatPhone(digits: string) {
  const d = digits.slice(0, 9);
  return [d.slice(0, 2), d.slice(2, 5), d.slice(5, 7), d.slice(7, 9)].filter(Boolean).join(" ");
}

/** Keep the 9 national digits, also when someone pastes "+998 90 123 45 67". */
export function phoneDigits(input: string) {
  let d = input.replace(/\D/g, "");
  if (d.length > 9 && d.startsWith("998")) d = d.slice(3);
  return d.slice(0, 9);
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Error message key per invalid field, in the order the fields appear on the page. */
export function validate(d: Draft, store: string | null): Partial<Record<FieldKey, keyof Dictionary["checkout"]["errors"]>> {
  const errors: Partial<Record<FieldKey, keyof Dictionary["checkout"]["errors"]>> = {};
  if (d.method === "pickup" && !store) errors.store = "store";
  if (!d.firstName.trim()) errors.firstName = "required";
  if (!d.lastName.trim()) errors.lastName = "required";
  if (!d.phone) errors.phone = "required";
  else if (d.phone.length !== 9) errors.phone = "phone";
  if (!d.email.trim()) errors.email = "required";
  else if (!EMAIL.test(d.email.trim())) errors.email = "email";
  if (d.method === "ship") {
    if (!d.region) errors.region = "required";
    if (!d.city.trim()) errors.city = "required";
    if (!d.street.trim()) errors.street = "required";
    if (!d.house.trim()) errors.house = "required";
    if (!d.apartment.trim()) errors.apartment = "required";
    // The courier note is optional.
  }
  return errors;
}
