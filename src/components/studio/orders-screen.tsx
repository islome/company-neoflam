import { Suspense } from "react";
import { notFound } from "next/navigation";
import { hasLocale, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { getStudioOrders, ordersFingerprint } from "@/lib/studio/studio-orders";
import { telegramState } from "@/lib/telegram";
import { StudioGate } from "./studio-gate";
import { OrdersApp, type OrdersView } from "./orders-app";

/** The Studio's Orders and Archive pages: the same screen, showing unpaid or paid orders. */
export function OrdersScreen({ params, view }: { params: Promise<{ lang: string }>; view: OrdersView }) {
  return (
    <main id="main" className="mx-auto max-w-screen-2xl px-4 pt-28 pb-24 sm:px-6 lg:px-12">
      <Suspense fallback={<p className="body-6 text-ink-soft">Loading {view === "archive" ? "the archive" : "orders"}…</p>}>
        <Gate params={params} view={view} />
      </Suspense>
    </main>
  );
}

async function Gate({ params, view }: { params: Promise<{ lang: string }>; view: OrdersView }) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  return (
    <StudioGate>
      <Screen lang={lang} view={view} />
    </StudioGate>
  );
}

async function Screen({ lang, view }: { lang: Locale; view: OrdersView }) {
  // Both pages load every order: the summary cards and the Orders badge count across both.
  const [orders, dict] = await Promise.all([getStudioOrders(), getDictionary(lang)]);
  // Taken after the orders (loading them may cancel expired ones), so the page starts in step.
  const version = await ordersFingerprint().catch(() => "");
  return (
    <OrdersApp
      view={view}
      orders={orders}
      version={version}
      now={new Date().toISOString()}
      canSave={getSupabaseAdmin() !== null}
      telegram={telegramState()}
      colorNames={dict.catalog.colors}
      variantTypeNames={dict.detail.variantTypes}
      units={{ cm: dict.detail.cm, litre: dict.detail.litre }}
    />
  );
}
