"use client";

import { useState, useTransition } from "react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/uz";
import { deviceId } from "@/lib/shop-store";
import { payLink } from "@/app/[lang]/account/actions";

const NAMES = { payme: "Payme", click: "Click" } as const;

/** Opens Payme's or Click's page for an unpaid online order. The link is made on the server for this browser's own order. */
export function PayOnline({
  number,
  method,
  lang,
  t,
}: {
  number: number;
  method: keyof typeof NAMES;
  lang: Locale;
  t: Dictionary["account"];
}) {
  const [opening, start] = useTransition();
  const [failed, setFailed] = useState(false);
  const open = () =>
    start(async () => {
      setFailed(false);
      try {
        const url = await payLink(number, deviceId() ?? "", lang);
        if (!url) return setFailed(true);
        window.location.assign(url);
      } catch {
        setFailed(true);
      }
    });
  return (
    <div className="mt-4 flex flex-wrap items-center justify-end gap-3">
      {failed && (
        <p role="alert" className="caption-1 text-brand">
          {t.payFailed}
        </p>
      )}
      <button
        type="button"
        onClick={open}
        disabled={opening}
        aria-busy={opening}
        className={`button-md rounded-full px-6 py-3 text-white transition-[background-color,transform] duration-300 active:scale-[0.98] ${
          opening ? "animate-pulse cursor-wait bg-ink/70" : "bg-ink hover:bg-ink/85"
        }`}
      >
        {t.payWith.replace("{method}", NAMES[method])}
      </button>
    </div>
  );
}
