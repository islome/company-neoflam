import "server-only";
import type { Locale } from "@/i18n/config";
import { clickCheckoutUrl, clickEnabled } from "@/lib/click";
import { paymeCheckoutUrl, paymeEnabled } from "@/lib/payme";

/** Payment methods the site takes online (customers pay on the provider's page, the order is marked paid by itself). */
export type OnlineMethod = "payme" | "click";

/** Whether this payment method is connected (its keys are set), so orders with it are paid online. */
export function isOnline(method: string): method is OnlineMethod {
  return (method === "payme" && paymeEnabled()) || (method === "click" && clickEnabled());
}

/** The provider's payment page for an order. */
export function checkoutUrl(
  method: OnlineMethod,
  order: { number: number; total_uzs: number; delivery_uzs: number | null },
  lang: Locale,
) {
  return method === "payme" ? paymeCheckoutUrl(order, lang) : clickCheckoutUrl(order, lang);
}

export { amountDue, expireAwaitingOrders } from "@/lib/payment-orders";
