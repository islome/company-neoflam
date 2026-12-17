"use client";

import Image from "next/image";
import { useMemo, useState } from "react";
import { Gift, ImageBroken, MagnifyingGlass, X } from "@phosphor-icons/react";
import type { ColorKey } from "@/data/catalog";
import type { PickOption } from "@/lib/studio/pick-options";
import { Swatch } from "@/components/catalog/swatch";
import { formatUzs } from "./product-picker";

/** The gift as shown on the card: a product from the shop, or a gift an offer names (such as "FIKA lid"). */
export type GiftCard = { name: string; image: string | null; detail?: string };

/** Card text for a gift that is a product in the shop: its colours and what it costs. */
export function giftCard(option: PickOption, colorNames: Record<ColorKey, string>): GiftCard {
  return {
    name: option.name,
    image: option.image || null,
    detail: [option.colors.map((c) => colorNames[c]).join(", "), option.price !== null ? `worth ${formatUzs(option.price)}` : null]
      .filter(Boolean)
      .join(" · "),
  };
}

/**
 * The free gift that comes with a product or set. "Add a gift" opens every product in the shop, with its photo and
 * name, to pick from; products with the same name show their colours to tell them apart.
 */
export function GiftField({
  current,
  value,
  onPick,
  onRemove,
  options,
  colorNames,
  legend = "Gift (optional: given free with every one bought)",
  note,
}: {
  /** The gift shown on the card, or null for none. */
  current: GiftCard | null;
  /** The chosen gift product, highlighted in the list. */
  value: string | null;
  onPick: (slug: string) => void;
  onRemove: () => void;
  options: PickOption[];
  colorNames: Record<ColorKey, string>;
  legend?: string;
  /** Shown under the card, e.g. "Saved with the product". */
  note?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const sorted = useMemo(() => [...options].sort((a, b) => a.name.localeCompare(b.name)), [options]);
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const shown = sorted.filter((o) => {
    const text = `${o.name} ${o.collection ?? ""} ${o.colors.map((c) => colorNames[c]).join(" ")}`.toLowerCase();
    return words.every((w) => text.includes(w));
  });
  const pick = (slug: string) => {
    onPick(slug);
    setOpen(false);
    setQuery("");
  };

  return (
    <fieldset className="mt-5">
      <legend className="caption-5 text-ink-soft">{legend}</legend>

      {current && !open ? (
        <div className="mt-2 flex max-w-xl items-center gap-3 rounded-lg border border-[#f0d9b5] bg-[#fff8ec] p-2">
          <ProductThumb src={current.image} className="size-14" />
          <span className="min-w-0 flex-1">
            <span className="caption-5 inline-flex items-center gap-1 text-brand">
              <Gift weight="fill" className="size-3.5" /> Gift
            </span>
            <span className="caption-1 block truncate text-ink">{current.name}</span>
            {current.detail && <span className="caption-5 block truncate text-ink-soft">{current.detail}</span>}
          </span>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="caption-1 rounded-full border border-line bg-white px-3 py-1.5 text-ink hover:bg-mist"
          >
            Change
          </button>
          <button
            type="button"
            onClick={onRemove}
            aria-label="Remove the gift"
            title="Remove the gift"
            className="rounded-full p-2 text-ink-soft hover:bg-white hover:text-ink"
          >
            <X weight="bold" className="size-4" />
          </button>
        </div>
      ) : !open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="caption-1 mt-2 inline-flex items-center gap-2 rounded-full border border-brand/40 px-4 py-2 text-brand transition-colors duration-300 hover:bg-brand hover:text-white"
        >
          <Gift weight="bold" className="size-4" /> Add a gift
        </button>
      ) : null}
      {note && !open && <p className="caption-5 mt-2 text-ink-soft">{note}</p>}

      {open && (
        <div className="mt-2 rounded-lg border border-line bg-white p-3">
          <div className="flex items-center gap-2">
            <label className="relative block flex-1">
              <span className="sr-only">Filter the products</span>
              <MagnifyingGlass className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-soft" />
              <input
                type="search"
                value={query}
                autoFocus
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") setOpen(false);
                  if (e.key === "Enter") {
                    e.preventDefault();
                    if (shown[0]) pick(shown[0].slug);
                  }
                }}
                placeholder="Filter by name, brand or colour"
                className="body-6 w-full rounded-lg border border-line bg-white py-2 pr-3 pl-9 text-ink"
              />
            </label>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="caption-1 rounded-full px-3 py-2 text-ink-soft hover:bg-mist hover:text-ink"
            >
              Cancel
            </button>
          </div>
          <p className="caption-5 mt-2 text-ink-soft">
            {shown.length} {shown.length === 1 ? "product" : "products"} · click one to make it the gift
          </p>
          <ul className="mt-2 grid max-h-[420px] grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3 lg:grid-cols-4">
            {shown.map((o) => (
              <li key={o.slug}>
                <button
                  type="button"
                  onClick={() => pick(o.slug)}
                  aria-pressed={o.slug === value}
                  className={`flex h-full w-full flex-col gap-2 rounded-lg border p-2 text-left transition-colors duration-200 ${
                    o.slug === value ? "border-ink" : "border-line hover:border-ink/40 hover:bg-mist/40"
                  }`}
                >
                  <ProductThumb src={o.image} className="aspect-square w-full" />
                  <span className="caption-1 line-clamp-2 text-ink">{o.name}</span>
                  {o.colors.length > 0 && (
                    <span className="flex items-center gap-1" aria-label={o.colors.map((c) => colorNames[c]).join(", ")}>
                      {o.colors.map((c) => (
                        <Swatch key={c} color={c} className="size-3" />
                      ))}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </fieldset>
  );
}

function ProductThumb({ src, className }: { src: string | null; className: string }) {
  return (
    <span className={`relative block shrink-0 overflow-hidden rounded-md bg-[#ebebeb] ${className}`}>
      {src ? (
        <Image src={src} alt="" fill unoptimized className="object-cover mix-blend-multiply" />
      ) : (
        <ImageBroken aria-hidden className="absolute inset-0 m-auto size-5 text-ink-soft" />
      )}
    </span>
  );
}
