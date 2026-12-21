/** Shared shape of the legal pages (data policy, privacy, public offer). */

/** A paragraph (`strong` is a phrase in it to bold), a bullet list, label/value rows, or a table. */
export type LegalBlock =
  | { p: string; strong?: string }
  | { list: string[]; lead?: string }
  | { rows: [label: string, value: string][] }
  | { table: { head: string[]; rows: string[][] } };

/** `part` starts a new part of the document ("I qism. Maxfiylik siyosati") above this section. */
export type LegalSection = { title: string; part?: string; blocks: LegalBlock[] };

export type LegalDocument = {
  title: string;
  subtitle: string;
  effective: string;
  intro: string;
  sections: LegalSection[];
  closing: string;
};

/** Operator contacts as given in the documents; they become tappable links on the page. */
export const LEGAL_EMAIL = "info@neoflam.uz";
export const LEGAL_PHONE = "+998 (88) 470-55-55";
