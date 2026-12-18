import type { Variant } from "@/data/variants";
import type { PayMethod } from "@/lib/checkout-draft";

/** Order data shared by the Studio's orders page (client) and its loader and actions (server). */

export const orderStatuses = ["awaiting_payment", "new", "confirmed", "ready_for_pickup", "shipped", "completed", "cancelled"] as const;
export type OrderStatus = (typeof orderStatuses)[number];

export const paymentStatuses = ["unpaid", "paid", "refunded"] as const;
export type PaymentStatus = (typeof paymentStatuses)[number];

export type OrderEvent = {
  kind: "status" | "payment" | "delivery" | "note";
  from: string | null;
  to: string | null;
  at: string;
};

export type StudioOrderItem = {
  slug: string;
  name: string;
  image: string | null;
  variant: Variant | null;
  color: string | null;
  qty: number;
  unitPrice: number;
  /** The price before a running offer's discount, when there was one. */
  listPrice: number | null;
  total: number;
  gift: boolean;
  /** The offer that made the discount or gave the gift. */
  offer: string | null;
};

export type StudioOrder = {
  number: number;
  createdAt: string;
  updatedAt: string;
  status: OrderStatus;
  locale: "uz" | "ru" | "en";
  customer: {
    id: string;
    firstName: string;
    lastName: string;
    /** The 9 digits after +998. */
    phone: string;
    email: string;
    /** All of this customer's orders, this one included. */
    orders: number;
  };
  method: "ship" | "pickup";
  address: {
    region: string | null;
    city: string | null;
    street: string | null;
    house: string | null;
    apartment: string | null;
    note: string | null;
  };
  pickup: { store: string; address: string | null } | null;
  /** online: a Payme or Click order with that provider connected, so it is marked paid by itself. */
  payment: { method: PayMethod; status: PaymentStatus; online: boolean };
  promo: { code: string; percent: number | null; off: number } | null;
  voucher: { code: string; off: number } | null;
  subtotal: number;
  /** How much running offers took off, before codes. */
  offerSavings: number;
  /** null until staff set the delivery fee (courier orders only). */
  delivery: number | null;
  /** Products after codes, without the delivery fee. */
  total: number;
  staffNote: string;
  items: StudioOrderItem[];
  events: OrderEvent[];
};

/** "901234567" → "+998 90 123 45 67". */
export function intlPhone(digits: string) {
  const d = digits.slice(0, 9);
  return `+998 ${[d.slice(0, 2), d.slice(2, 5), d.slice(5, 7), d.slice(7, 9)].filter(Boolean).join(" ")}`;
}

/** 1250000 → "1 250 000 so‘m". */
export function uzs(n: number) {
  return `${Math.round(n).toLocaleString("ru-RU").replace(/\s/g, " ")} so‘m`;
}
