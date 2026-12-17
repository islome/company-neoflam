import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { hasLocale, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { getStudioOrders } from "@/lib/studio/studio-orders";
import { telegramState } from "@/lib/telegram";
import { StudioGate } from "@/components/studio/studio-gate";
import { OrdersApp } from "@/components/studio/orders-app";

export const metadata: Metadata = { title: "Orders · Studio · Neoflam", robots: { index: false, follow: false } };

/** Staff tool: see the orders customers placed on the site and move them along. */
export default function OrdersPage({ params }: PageProps<"/[lang]/studio/orders">) {
  return (
    <main id="main" className="mx-auto max-w-screen-2xl px-4 pt-28 pb-24 sm:px-6 lg:px-12">
      <Suspense fallback={<p className="body-6 text-ink-soft">Loading orders…</p>}>
        <Gate params={params} />
      </Suspense>
    </main>
  );
}

async function Gate({ params }: { params: PageProps<"/[lang]/studio/orders">["params"] }) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  return (
    <StudioGate>
      <Orders lang={lang} />
    </StudioGate>
  );
}

async function Orders({ lang }: { lang: Locale }) {
  const [orders, dict] = await Promise.all([getStudioOrders(), getDictionary(lang)]);
  return (
    <OrdersApp
      orders={orders}
      now={new Date().toISOString()}
      canSave={getSupabaseAdmin() !== null}
      telegram={telegramState()}
      colorNames={dict.catalog.colors}
      variantTypeNames={dict.detail.variantTypes}
      units={{ cm: dict.detail.cm, litre: dict.detail.litre }}
    />
  );
}
