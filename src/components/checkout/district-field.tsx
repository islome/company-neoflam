"use client";

import { useState } from "react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/uz";
import type { RegionId } from "@/lib/checkout-draft";
import { districtOptions } from "@/config/districts";
import { SelectField, TextField } from "./fields";

const OTHER = "__other";

/**
 * District or city picker that follows the chosen region. "Other" swaps in a text field, so a customer
 * whose district isn't listed can still type it. Remount it (key={region}) when the region changes.
 */
export function DistrictField({
  region,
  value,
  lang,
  t,
  error,
  onChange,
  onBlur,
}: {
  region: RegionId | "";
  value: string;
  lang: Locale;
  t: Dictionary["checkout"];
  error?: string;
  onChange: (value: string) => void;
  onBlur: () => void;
}) {
  const options = region ? districtOptions(region, lang) : [];
  const inList = options.some((o) => o.value === value);
  const [other, setOther] = useState(!!value && !inList);

  return (
    <div className="flex flex-col gap-3">
      <SelectField
        id={other ? "co-city-select" : "co-city"}
        name="city-select"
        label={t.fields.city}
        disabled={!region}
        value={other ? OTHER : inList ? value : ""}
        error={other ? undefined : error}
        onBlur={onBlur}
        onChange={(e) => {
          const next = e.target.value;
          if (next === OTHER) {
            setOther(true);
            onChange("");
            // Let the text field render, then put the cursor in it.
            requestAnimationFrame(() => document.getElementById("co-city")?.focus());
          } else {
            setOther(false);
            onChange(next);
          }
        }}
        className={!region ? "opacity-60" : ""}
      >
        <option value="" disabled>
          {region ? t.choose : t.fields.cityFirst}
        </option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
        {region && <option value={OTHER}>{t.fields.cityOther}</option>}
      </SelectField>

      {other && (
        <TextField
          id="co-city"
          name="city"
          label={t.fields.cityType}
          autoComplete="address-level2"
          maxLength={120}
          value={value}
          error={error}
          onChange={(e) => onChange(e.target.value)}
          onBlur={onBlur}
        />
      )}
    </div>
  );
}
