"use client";

import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from "react";
import { CaretDown } from "@phosphor-icons/react";

/*
 * Outlined fields with a label that sits inside the box and floats to the top edge once the
 * field has focus or a value (Nike checkout style). Only transform and opacity animate.
 */

const box =
  "peer body-3 h-14 w-full rounded-xl border bg-white px-4 pt-6 pb-2 text-ink outline-none transition-colors duration-300 focus:border-ink focus:ring-1 focus:ring-ink focus-visible:outline-none";
const boxState = (invalid: boolean) => (invalid ? "border-brand" : "border-hairline-strong hover:border-ink/40");
const label =
  "body-3 pointer-events-none absolute top-4 left-4 origin-top-left text-steel transition-transform duration-300";
const floated = "-translate-y-3 scale-75";
const floatOnInput = "peer-focus:-translate-y-3 peer-focus:scale-75 peer-[:not(:placeholder-shown)]:-translate-y-3 peer-[:not(:placeholder-shown)]:scale-75";

type Common = {
  id: string;
  label: string;
  /** Not required: shown after the label in lighter text (e.g. "optional"); "" drops the asterisk only. */
  optional?: string;
  hint?: string;
  error?: string;
  className?: string;
};

function Message({ id, hint, error }: { id: string; hint?: string; error?: string }) {
  if (error)
    return (
      <p id={`${id}-msg`} className="caption-5 mt-1 px-4 text-brand">
        {error}
      </p>
    );
  if (hint)
    return (
      <p id={`${id}-msg`} className="caption-5 mt-1 px-4 text-steel">
        {hint}
      </p>
    );
  return null;
}

function Label({ id, text, optional, always }: { id: string; text: string; optional?: string; always?: boolean }) {
  return (
    <label htmlFor={id} className={`${label} ${always ? floated : floatOnInput} right-4`}>
      {/* truncate on the inner span: body-3's text-wrap: pretty would otherwise undo nowrap on the label. */}
      <span className="block truncate">
        {text}
        {optional === undefined ? (
          <span aria-hidden> *</span>
        ) : optional ? (
          <span className="text-steel/70"> ({optional})</span>
        ) : null}
      </span>
    </label>
  );
}

export function TextField({
  id,
  label: text,
  optional,
  hint,
  error,
  className = "",
  prefix,
  ...input
}: Common & { prefix?: ReactNode } & Omit<InputHTMLAttributes<HTMLInputElement>, "id" | "className" | "prefix">) {
  return (
    <div className={className}>
      <div className="relative">
        <input
          id={id}
          placeholder={input.placeholder ?? " "}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || hint ? `${id}-msg` : undefined}
          aria-required={optional === undefined ? true : undefined}
          className={`${box} ${boxState(!!error)} ${prefix ? "pl-16 placeholder:text-steel/60" : "placeholder:text-transparent"}`}
          {...input}
        />
        {prefix && <span className="body-3 pointer-events-none absolute top-6 left-4 text-ink">{prefix}</span>}
        <Label id={id} text={text} optional={optional} always={!!prefix} />
      </div>
      <Message id={id} hint={hint} error={error} />
    </div>
  );
}

export function SelectField({
  id,
  label: text,
  optional,
  hint,
  error,
  className = "",
  children,
  ...select
}: Common & Omit<SelectHTMLAttributes<HTMLSelectElement>, "id" | "className">) {
  return (
    <div className={className}>
      <div className="relative">
        <select
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || hint ? `${id}-msg` : undefined}
          aria-required={optional === undefined ? true : undefined}
          className={`${box} ${boxState(!!error)} cursor-pointer appearance-none pr-12 ${select.value ? "" : "text-steel"}`}
          {...select}
        >
          {children}
        </select>
        <Label id={id} text={text} optional={optional} always />
        <CaretDown
          aria-hidden
          weight="bold"
          className="pointer-events-none absolute top-1/2 right-4 size-4 -translate-y-1/2 text-ink"
        />
      </div>
      <Message id={id} hint={hint} error={error} />
    </div>
  );
}
