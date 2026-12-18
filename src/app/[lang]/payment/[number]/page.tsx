import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale, locales } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { PaymentResultView } from "@/components/checkout/payment-result";

export async function generateMetadata({ params }: PageProps<"/[lang]/payment/[number]">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const { payment } = await getDictionary(lang);
  return { title: `${payment.title} · Neoflam`, robots: { index: false } };
}

/**
 * One sample number so the page shell can be built ahead (the layout reads the address). Real order numbers
 * render on their first visit; the page holds no order data itself, the browser asks for it.
 */
export function generateStaticParams() {
  return locales.map((lang) => ({ lang, number: "100000" }));
}

/** Where Payme sends the customer back after paying (or giving up): shows how the payment went. */
export default function PaymentPage({ params }: PageProps<"/[lang]/payment/[number]">) {
  return (
    <main id="main" className="mx-auto max-w-xl px-4 pt-28 pb-24 text-center sm:px-6">
      <Suspense fallback={<div className="mx-auto mt-16 size-16 animate-pulse rounded-full bg-mist" />}>
        <Result params={params} />
      </Suspense>
    </main>
  );
}

async function Result({ params }: { params: PageProps<"/[lang]/payment/[number]">["params"] }) {
  const { lang, number } = await params;
  const n = Number(number);
  if (!hasLocale(lang) || !Number.isSafeInteger(n) || n <= 0) notFound();
  const dict = await getDictionary(lang);
  return <PaymentResultView number={n} lang={lang} t={dict.payment} account={dict.account} catalog={dict.catalog} />;
}
