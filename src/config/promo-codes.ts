import "server-only";

/**
 * Gift vouchers and promo codes accepted at checkout. Checked on the server (see
 * src/app/[lang]/checkout/actions.ts), so this list never reaches the browser.
 * Codes are matched without regard to case or spaces.
 *
 * Example entries:
 *   { code: "NEOFLAM10", kind: "promo", percent: 10 }
 *   { code: "GIFT-500K", kind: "voucher", amount: 500000 }   // sum in so‘m
 *
 * Move this to a Supabase table once codes need to be managed without a deploy.
 */
export type CodeEntry =
  | { code: string; kind: "promo"; percent: number }
  | { code: string; kind: "voucher"; amount: number };

export const codes: CodeEntry[] = [];
