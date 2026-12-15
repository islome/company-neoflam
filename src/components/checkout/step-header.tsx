"use client";

import { Check } from "@phosphor-icons/react";

/**
 * Heading for one checkout step. A finished step gets a green tick and an "Edit" link so the
 * customer can go back and fix a mistake; a step that hasn't opened yet is greyed out.
 */
export function StepHeader({
  id,
  title,
  state,
  editLabel,
  onEdit,
}: {
  id: string;
  title: string;
  state: "active" | "done" | "waiting";
  editLabel?: string;
  onEdit?: () => void;
}) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <h2
        id={id}
        tabIndex={-1}
        className={`heading-5 flex items-center gap-2 outline-none ${state === "waiting" ? "text-steel" : "text-ink"}`}
      >
        {title}
        {state === "done" && <Check weight="bold" className="size-5 text-open" aria-hidden />}
      </h2>
      {state === "done" && onEdit && editLabel && (
        <button
          type="button"
          onClick={onEdit}
          aria-label={`${editLabel}: ${title}`}
          className="title-4 rounded-sm text-ink underline underline-offset-4 transition-colors duration-300 hover:text-ink-soft"
        >
          {editLabel}
        </button>
      )}
    </div>
  );
}
