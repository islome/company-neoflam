"use client";

import { Plus } from "@phosphor-icons/react";
import { shop } from "@/lib/shop-store";

/**
 * Small "add to bag" for one piece of a set, on the set's page. Only for pieces with nothing to choose (no sizes,
 * at most one colour); the bag's "added" popup confirms it, as everywhere else.
 */
export function AddPieceButton({
  slug,
  name,
  image,
  subtitle,
  label,
  ariaLabel,
}: {
  slug: string;
  name: string;
  image: string;
  subtitle: string;
  label: string;
  ariaLabel: string;
}) {
  return (
    <button
      type="button"
      onClick={() => shop.add(slug, null, { name, image, subtitle })}
      aria-label={ariaLabel}
      className="caption-1 inline-flex shrink-0 items-center gap-1 rounded-full border border-ink/15 px-3 py-1.5 text-ink transition-[border-color,transform] duration-300 hover:border-ink active:scale-[0.98]"
    >
      <Plus weight="bold" className="size-3.5" aria-hidden />
      {label}
    </button>
  );
}
