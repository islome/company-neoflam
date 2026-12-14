import type { StaticImageData } from "next/image";
import pots from "../../public/images/products/pots-window.jpg";
import pans from "../../public/images/products/frying-pan-closeup.jpg";
import deep from "../../public/images/products/deep-pans-table.jpg";
import type { TypeKey } from "@/data/catalog";

/** The home page cards are the product types, so each card opens the catalog filtered to its type. */
export type CategoryKey = TypeKey;

/** Product categories in display order, each with its photo. */
export const categories: { key: CategoryKey; image: StaticImageData }[] = [
  { key: "pots", image: pots },
  { key: "pans", image: pans },
  { key: "deep", image: deep },
];
