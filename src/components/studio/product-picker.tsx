"use client";

import Image from "next/image";
import { useId, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ImageBroken, MagnifyingGlass, Plus, Trash } from "@phosphor-icons/react";
import type { PickOption } from "@/lib/studio/pick-options";
import { IconButton } from "./photo-field";

export const MAX_SET_ITEMS = 20;
const MAX_RESULTS = 8;

const uzs = (n: number) => `${new Intl.NumberFormat("ru-RU").format(n).replace(/\s/g, " ")} UZS`;
export const formatUzs = uzs;

/**
 * Pick the products a set contains: search by name, brand or web address, click (or press Enter) to add,
 * reorder and remove. The pieces show on the set's page in this order.
 */
export function ProductPicker({
  value,
  onChange,
  options,
  exclude,
  legend,
}: {
  value: string[];
  onChange: (next: string[]) => void;
  options: PickOption[];
  /** The set's own web address, so it can't contain itself. */
  exclude?: string;
  legend: React.ReactNode;
}) {
  const [query, setQuery] = useState("");
  const listId = useId();
  const bySlug = useMemo(() => new Map(options.map((o) => [o.slug, o])), [options]);

  const results = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    return options
      .filter((o) => !o.isSet && o.slug !== exclude && !value.includes(o.slug))
      .filter((o) => {
        const text = `${o.name} ${o.collection ?? ""} ${o.slug}`.toLowerCase();
        return words.every((w) => text.includes(w));
      })
      .sort((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name))
      .slice(0, MAX_RESULTS);
  }, [options, query, value, exclude]);

  const full = value.length >= MAX_SET_ITEMS;
  const add = (slug: string) => {
    if (full) return;
    onChange([...value, slug]);
    setQuery("");
  };
  const move = (i: number, to: number) => {
    const next = [...value];
    const [item] = next.splice(i, 1);
    next.splice(to, 0, item);
    onChange(next);
  };

  const pieces = value.map((slug) => bySlug.get(slug));
  const total = pieces.reduce((sum, p) => sum + (p?.price ?? 0), 0);
  const unpriced = pieces.filter((p) => p?.price == null).length;

  return (
    <fieldset className="mt-5">
      <legend className="caption-5 text-ink-soft">{legend}</legend>

      {value.length > 0 && (
        <ol className="mt-2 flex flex-col gap-2">
          {value.map((slug, i) => {
            const p = bySlug.get(slug);
            return (
              <li key={slug} className="flex items-center gap-3 rounded-lg border border-line bg-white p-2">
                <span className="caption-5 w-5 shrink-0 text-center text-ink-soft">{i + 1}</span>
                <Thumb src={p?.image} />
                <span className="min-w-0 flex-1">
                  <span className="caption-1 block truncate text-ink">{p?.name ?? slug}</span>
                  <span className="caption-5 block truncate text-ink-soft">
                    {p ? [p.collection, p.price !== null ? uzs(p.price) : "No price"].filter(Boolean).join(" · ") : "No longer exists"}
                    {p && !p.active && " · Hidden"}
                  </span>
                </span>
                <IconButton label={`Move ${p?.name ?? slug} up`} disabled={i === 0} onClick={() => move(i, i - 1)}>
                  <ArrowUp className="size-4" />
                </IconButton>
                <IconButton label={`Move ${p?.name ?? slug} down`} disabled={i === value.length - 1} onClick={() => move(i, i + 1)}>
                  <ArrowDown className="size-4" />
                </IconButton>
                <IconButton label={`Remove ${p?.name ?? slug} from the set`} onClick={() => onChange(value.filter((_, j) => j !== i))}>
                  <Trash className="size-4" />
                </IconButton>
              </li>
            );
          })}
        </ol>
      )}

      {value.length > 0 && (
        <p className="caption-5 mt-2 text-ink-soft">
          {value.length} {value.length === 1 ? "piece" : "pieces"} · separately {uzs(total)}
          {unpriced > 0 && ` (${unpriced} without a price)`}
        </p>
      )}

      {!full && (
        <div className="relative mt-3 max-w-xl">
          <label className="relative block">
            <span className="sr-only">Search products to add</span>
            <MagnifyingGlass className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-soft" />
            <input
              type="search"
              value={query}
              role="combobox"
              aria-expanded={results.length > 0}
              aria-controls={listId}
              aria-autocomplete="list"
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  if (results[0]) add(results[0].slug);
                }
                if (e.key === "Escape") setQuery("");
              }}
              placeholder={value.length ? "Search for another product…" : "Search products by name or brand, e.g. apex 24"}
              className="body-6 w-full rounded-lg border border-line bg-white py-2.5 pr-3 pl-9 text-ink"
            />
          </label>
          {query.trim() && (
            <ul id={listId} role="listbox" className="mt-1 flex flex-col gap-0.5 rounded-lg border border-line bg-white p-1 shadow-sm">
              {results.length === 0 ? (
                <li className="caption-5 px-3 py-2 text-ink-soft">No products match “{query.trim()}”.</li>
              ) : (
                results.map((o) => (
                  <li key={o.slug} role="option" aria-selected={false}>
                    <button
                      type="button"
                      onClick={() => add(o.slug)}
                      className="flex w-full items-center gap-3 rounded-md p-1.5 text-left hover:bg-mist"
                    >
                      <Thumb src={o.image} />
                      <span className="min-w-0 flex-1">
                        <span className="caption-1 block truncate text-ink">{o.name}</span>
                        <span className="caption-5 block truncate text-ink-soft">
                          {[o.collection, o.price !== null ? uzs(o.price) : "No price", o.active ? null : "Hidden"]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                      </span>
                      <Plus weight="bold" className="size-4 shrink-0 text-ink-soft" />
                    </button>
                  </li>
                ))
              )}
            </ul>
          )}
        </div>
      )}
    </fieldset>
  );
}

function Thumb({ src }: { src?: string }) {
  return (
    <span className="relative size-10 shrink-0 overflow-hidden rounded-md bg-[#ebebeb]">
      {src ? (
        <Image src={src} alt="" fill unoptimized className="object-cover mix-blend-multiply" />
      ) : (
        <ImageBroken aria-hidden className="absolute inset-0 m-auto size-4 text-ink-soft" />
      )}
    </span>
  );
}
