"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { CheckCircle, Clock, Info, XCircle } from "@phosphor-icons/react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/uz";
import { formatPrice } from "@/lib/catalog/format-price";
import { deviceId } from "@/lib/shop-store";
import { paymentResult, type PaymentResult } from "@/app/[lang]/account/actions";
import { PayOnline } from "@/components/account/pay-online";
import { Fireworks } from "./fireworks";

/** Payme usually confirms before the customer is back; give it up to ~15 seconds before saying it didn't go through. */
const WAIT_MS = 15_000;
const EVERY_MS = 2000;

type Props = {
  number: number;
  lang: Locale;
  t: Dictionary["payment"];
  account: Dictionary["account"];
  catalog: Dictionary["catalog"];
};

export function PaymentResultView({ number, lang, t, account, catalog }: Props) {
  // undefined: still checking; null: not this browser's order.
  const [result, setResult] = useState<PaymentResult | null | undefined>(undefined);
  const [checking, setChecking] = useState(true);
  const [round, setRound] = useState(0);

  const check = useCallback(() => {
    setChecking(true);
    setRound((r) => r + 1);
  }, []);

  useEffect(() => {
    let live = true;
    let timer: number | undefined;
    const until = Date.now() + WAIT_MS;
    const poll = async () => {
      const r = await paymentResult(number, deviceId() ?? "").catch(() => undefined);
      if (!live) return;
      if ((r === undefined || r?.state === "awaiting") && Date.now() + EVERY_MS < until) {
        timer = window.setTimeout(poll, EVERY_MS);
        return;
      }
      setResult(r);
      setChecking(false);
    };
    void poll();
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [number, round]);

  useEffect(() => {
    if (!checking) document.getElementById("pay-result-title")?.focus({ preventScroll: true });
  }, [checking]);

  const orderLine = (
    <div className="mt-8 rounded-2xl bg-mist p-6">
      <p className="title-4 text-steel">{t.order.replace("{n}", String(number))}</p>
      {result && <p className="heading-3 mt-1 text-ink tabular-nums">{formatPrice(result.total, catalog)}</p>}
    </div>
  );
  const links = (
    <div className="mt-8 flex flex-wrap justify-center gap-3">
      <Link
        href={`/${lang}/account/orders`}
        className="button-md inline-flex rounded-full border border-ink/15 px-6 py-3 text-ink transition-colors duration-300 hover:border-ink"
      >
        {t.myOrders}
      </Link>
      <Link
        href={`/${lang}/products`}
        className="button-md inline-flex rounded-full border border-ink/15 px-6 py-3 text-ink transition-colors duration-300 hover:border-ink"
      >
        {t.shop}
      </Link>
    </div>
  );

  if (checking) {
    return (
      <div role="status" aria-live="polite">
        <Clock className="mx-auto size-16 animate-pulse text-steel" aria-hidden />
        <h1 className="heading-4 mt-6 text-ink">{t.checking}</h1>
        <p className="body-3 mt-3 text-ink-soft">{t.checkingBody}</p>
      </div>
    );
  }

  const title = (text: string) => (
    <h1 id="pay-result-title" tabIndex={-1} className="heading-4 mt-6 text-ink outline-none">
      {text}
    </h1>
  );

  if (!result) {
    return (
      <div>
        <Info className="mx-auto size-16 text-steel" aria-hidden />
        {title(t.unknownTitle)}
        <p className="body-3 mt-3 text-ink-soft">{t.unknownBody}</p>
        {links}
      </div>
    );
  }

  if (result.state === "paid") {
    return (
      <div>
        <Fireworks order={result.number} />
        <CheckCircle weight="fill" className="mx-auto size-16 text-open" aria-hidden />
        {title(t.paidTitle)}
        {orderLine}
        <p className="body-3 mt-6 text-ink">{result.method === "pickup" ? t.paidPickup : t.paidShip}</p>
        {links}
      </div>
    );
  }

  if (result.state === "awaiting") {
    return (
      <div>
        <XCircle weight="fill" className="mx-auto size-16 text-brand" aria-hidden />
        {title(t.failedTitle)}
        {orderLine}
        <p className="body-3 mt-6 text-ink-soft">{t.failedBody}</p>
        {result.payOnline && (
          <div className="flex justify-center [&>div]:justify-center">
            <PayOnline number={result.number} method={result.payOnline} lang={lang} t={account} />
          </div>
        )}
        <button
          type="button"
          onClick={check}
          className="button-sm mt-4 rounded-full px-4 py-2 text-ink underline underline-offset-4 hover:opacity-70"
        >
          {t.checkAgain}
        </button>
        {links}
      </div>
    );
  }

  return (
    <div>
      <Info className="mx-auto size-16 text-steel" aria-hidden />
      {title(result.state === "cancelled" ? t.cancelledTitle : t.refundedTitle)}
      {orderLine}
      <p className="body-3 mt-6 text-ink-soft">{result.state === "cancelled" ? t.cancelledBody : t.refundedBody}</p>
      {links}
    </div>
  );
}
