"use client";

import { useEffect, useRef } from "react";
import { motion, useReducedMotion } from "motion/react";
import { X } from "@phosphor-icons/react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/uz";
import { districtText } from "@/config/districts";
import { type Draft, formatPhone } from "@/lib/checkout-draft";

const EASE = [0.22, 1, 0.36, 1] as const;

/** The delivery address as the customer typed it, one line per part. */
export function addressLines(d: Draft, t: Dictionary["checkout"], lang: Locale) {
  return [
    [d.street.trim(), d.house.trim()].filter(Boolean).join(", "),
    d.apartment.trim(),
    [districtText(d.region, d.city.trim(), lang), d.region ? t.regions[d.region] : ""].filter(Boolean).join(", "),
    d.note.trim(),
  ].filter(Boolean);
}

/** "Confirm your address" step shown after the delivery form is saved, before payment opens. */
export function AddressDialog({
  lines,
  name,
  phone,
  t,
  closeLabel,
  onEdit,
  onClose,
  onConfirm,
}: {
  lines: string[];
  name: string;
  phone: string;
  t: Dictionary["checkout"];
  closeLabel: string;
  onEdit: () => void;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const confirmRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const node = dialogRef.current;
    confirmRef.current?.focus();
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeRef.current();
      // Keep Tab inside the dialog.
      if (e.key !== "Tab" || !node) return;
      const items = node.querySelectorAll<HTMLElement>("button");
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
      // Give focus back to the button that opened the dialog, unless "Edit" already moved it to a field.
      const lost = document.activeElement === document.body || node?.contains(document.activeElement);
      if (lost && opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3, ease: EASE }}
      className="fixed inset-0 z-[70] flex items-end justify-center bg-ink/40 sm:items-center sm:p-6"
      onClick={onClose}
    >
      <motion.div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="co-confirm-title"
        aria-describedby="co-confirm-check"
        initial={reduce ? { opacity: 0 } : { opacity: 0, y: 32 }}
        animate={{ opacity: 1, y: 0 }}
        exit={reduce ? { opacity: 0 } : { opacity: 0, y: 32 }}
        transition={{ duration: 0.5, ease: EASE }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-t-3xl bg-white p-6 sm:rounded-3xl sm:p-8"
      >
        <div className="flex items-start justify-between gap-4">
          <h2 id="co-confirm-title" className="heading-4 text-ink">
            {t.confirm.title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={closeLabel}
            className="flex size-10 shrink-0 items-center justify-center rounded-full bg-mist text-ink transition-colors duration-300 hover:bg-line"
          >
            <X weight="bold" className="size-5" />
          </button>
        </div>

        <div className="mt-6 rounded-2xl border border-hairline p-6">
          <div className="flex items-baseline justify-between gap-4">
            <p className="title-4 text-steel">{t.confirm.entered}</p>
            <button
              type="button"
              onClick={onEdit}
              className="title-4 rounded-sm text-ink underline underline-offset-4 transition-colors duration-300 hover:text-ink-soft"
            >
              {t.edit}
            </button>
          </div>
          <div className="body-3 mt-2 text-ink">
            <p>{name}</p>
            {lines.map((line, i) => (
              <p key={i}>{line}</p>
            ))}
            <p className="text-ink-soft">+998 {formatPhone(phone)}</p>
          </div>
        </div>

        <p id="co-confirm-check" className="body-6 mt-4 text-steel">
          {t.confirm.check}
        </p>

        <div className="mt-8 flex justify-end">
          <button
            ref={confirmRef}
            type="button"
            onClick={onConfirm}
            className="button-md w-full rounded-full bg-ink px-8 py-4 text-white transition-[background-color,transform] duration-300 hover:bg-ink/85 active:scale-[0.98] sm:w-auto"
          >
            {t.continue}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
