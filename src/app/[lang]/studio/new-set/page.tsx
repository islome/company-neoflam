import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { hasLocale, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { getStudioProducts } from "@/lib/catalog/products";
import { toPickOptions } from "@/lib/studio/pick-options";
import { StudioGate } from "@/components/studio/studio-gate";
import { NewSet } from "@/components/studio/new-set";

export const metadata: Metadata = { title: "New set · Studio · Neoflam", robots: { index: false, follow: false } };

/** Staff tool: put a set together from products already in the shop. */
export default function NewSetPage({ params }: PageProps<"/[lang]/studio/new-set">) {
  return (
    <main id="main" className="mx-auto max-w-screen-2xl px-4 pt-28 pb-24 sm:px-6 lg:px-12">
      <Suspense fallback={<p className="body-6 text-ink-soft">Loading Studio…</p>}>
        <Gate params={params} />
      </Suspense>
    </main>
  );
}

async function Gate({ params }: { params: PageProps<"/[lang]/studio/new-set">["params"] }) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  return (
    <StudioGate>
      <Form lang={lang} />
    </StudioGate>
  );
}

async function Form({ lang }: { lang: Locale }) {
  const [dict, products] = await Promise.all([getDictionary(lang), getStudioProducts()]);
  const brands = [...new Set(products.map((p) => p.collection).filter((c): c is string => !!c))].sort((a, b) => a.localeCompare(b));
  return (
    <NewSet
      lang={lang}
      canSave={getSupabaseAdmin() !== null}
      options={toPickOptions(products)}
      brands={brands}
      colorNames={dict.catalog.colors}
      categoryNames={dict.catalog.categories}
      featureNames={dict.catalog.features}
    />
  );
}
