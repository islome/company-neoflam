"use client";

import { useState, type ReactNode } from "react";
import { CaretDown, Check } from "@phosphor-icons/react";
import { categoryKeys, colorKeys, priceRanges, typeKeys, type ColorKey, type PriceKey } from "@/data/catalog";
import type { Dictionary } from "@/i18n/dictionaries/uz";
import type { Filters, facetCounts } from "@/lib/catalog/catalog-filters";
import { Swatch } from "./swatch";

type Props = {
  t: Dictionary["catalog"];
  filters: Filters;
  counts: ReturnType<typeof facetCounts>;
  hasPrices: boolean;
  /** Show the pots / pans / deep pans group (once any product has a type). */
  hasTypes: boolean;
  onChange: (next: Filters) => void;
};

const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

/** Category list plus collapsible brand, collection, type, colour and price groups. Shared by sidebar and mobile sheet. */
export function FilterGroups({ t, filters, counts, hasPrices, hasTypes, onChange }: Props) {
  return (
    <div className="flex flex-col">
      <ul className="flex flex-col gap-1 pb-6">
        <CategoryItem
          label={t.all}
          count={counts.total}
          active={!filters.category}
          onClick={() => onChange({ ...filters, category: null })}
        />
        {categoryKeys.map((c) => (
          <CategoryItem
            key={c}
            label={t.categories[c]}
            count={counts.category[c]}
            active={filters.category === c}
            onClick={() => onChange({ ...filters, category: c })}
          />
        ))}
      </ul>

      {counts.brands.length > 0 && (
        <Group title={t.groups.brand} selected={filters.brands.length}>
          <NameList
            options={counts.brands}
            selected={filters.brands}
            onToggle={(slug) => onChange({ ...filters, brands: toggle(filters.brands, slug) })}
          />
        </Group>
      )}

      {counts.collections.length > 0 && (
        <Group title={t.groups.collection} selected={filters.collections.length}>
          <NameList
            options={counts.collections}
            selected={filters.collections}
            onToggle={(slug) => onChange({ ...filters, collections: toggle(filters.collections, slug) })}
          />
        </Group>
      )}

      {(hasTypes || filters.types.length > 0) && (
        <Group title={t.groups.type} selected={filters.types.length}>
          <ul className="flex flex-col gap-3">
            {typeKeys.map((k) => {
              const on = filters.types.includes(k);
              return (
                <li key={k}>
                  <label className="body-6 flex cursor-pointer items-center gap-3 text-ink has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-30">
                    <input
                      type="checkbox"
                      checked={on}
                      disabled={!on && counts.types[k] === 0}
                      onChange={() => onChange({ ...filters, types: toggle(filters.types, k) })}
                      className="size-5 rounded-md accent-ink"
                    />
                    <span className="flex-1">{t.types[k]}</span>
                    <span className="caption-5 text-ink-soft">{counts.types[k]}</span>
                  </label>
                </li>
              );
            })}
          </ul>
        </Group>
      )}

      <Group title={t.groups.color} selected={filters.colors.length}>
        <ul className="grid grid-cols-3 gap-x-2 gap-y-4">
          {colorKeys.map((c: ColorKey) => {
            const on = filters.colors.includes(c);
            const disabled = !on && counts.colors[c] === 0;
            return (
              <li key={c}>
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={on}
                  disabled={disabled}
                  onClick={() => onChange({ ...filters, colors: toggle(filters.colors, c) })}
                  className="group flex w-full flex-col items-center gap-2 rounded-lg py-1 disabled:cursor-not-allowed disabled:opacity-30"
                >
                  <span className="relative">
                    <Swatch
                      color={c}
                      className={`size-7 transition-transform duration-300 group-hover:scale-110 group-active:scale-[0.98] ${on ? "ring-2 ring-ink ring-offset-2" : ""}`}
                    />
                    {on && (
                      <Check
                        weight="bold"
                        className={`absolute inset-0 m-auto size-4 ${c === "black" || c === "red" ? "text-white" : "text-ink"}`}
                      />
                    )}
                  </span>
                  <span className="caption-5 text-center text-ink">{t.colors[c]}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </Group>

      {hasPrices && (
        <Group title={t.groups.price} selected={filters.prices.length}>
          <ul className="flex flex-col gap-3">
            {priceRanges.map(({ key }: { key: PriceKey }) => {
              const on = filters.prices.includes(key);
              return (
                <li key={key}>
                  <label className="body-6 flex cursor-pointer items-center gap-3 text-ink has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-30">
                    <input
                      type="checkbox"
                      checked={on}
                      disabled={!on && counts.prices[key] === 0}
                      onChange={() => onChange({ ...filters, prices: toggle(filters.prices, key) })}
                      className="size-5 rounded-md accent-ink"
                    />
                    {t.prices[key]}
                  </label>
                </li>
              );
            })}
          </ul>
        </Group>
      )}
    </div>
  );
}

function CategoryItem({
  label,
  count,
  active,
  onClick,
}: {
  label: string;
  count: number;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        aria-pressed={active}
        className={`flex w-full items-center justify-between rounded-lg py-1 text-left transition-colors duration-300 ${
          active ? "title-3 text-ink" : "body-3 text-ink-soft hover:text-ink"
        }`}
      >
        {label}
        <span className="caption-5 text-ink-soft">{count}</span>
      </button>
    </li>
  );
}

function Group({ title, selected, children }: { title: string; selected: number; children: ReactNode }) {
  const [open, setOpen] = useState(true);
  return (
    <div className="border-t border-line py-4">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="title-3 flex w-full items-center justify-between rounded-lg py-1 text-ink"
      >
        <span>
          {title}
          {selected > 0 && <span className="text-ink-soft"> ({selected})</span>}
        </span>
        <CaretDown weight="bold" className={`size-4 transition-transform duration-500 ${open ? "rotate-180" : ""}`} />
      </button>
      {open && <div className="pt-4">{children}</div>}
    </div>
  );
}

/** Checkboxes for brands or collections, with how many products each would show. */
function NameList({
  options,
  selected,
  onToggle,
}: {
  options: { slug: string; name: string; count: number }[];
  selected: string[];
  onToggle: (slug: string) => void;
}) {
  return (
    <ul className="flex flex-col gap-3">
      {options.map(({ slug, name, count }) => {
        const on = selected.includes(slug);
        return (
          <li key={slug}>
            <label className="body-6 flex cursor-pointer items-center gap-3 text-ink has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-30">
              <input
                type="checkbox"
                checked={on}
                disabled={!on && count === 0}
                onChange={() => onToggle(slug)}
                className="size-5 rounded-md accent-ink"
              />
              <span className="flex-1">{name}</span>
              <span className="caption-5 text-ink-soft">{count}</span>
            </label>
          </li>
        );
      })}
    </ul>
  );
}
