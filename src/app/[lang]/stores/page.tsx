import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { getStores } from "@/lib/stores";
import { StoreFinder } from "@/components/stores/store-finder";

export async function generateMetadata({ params }: PageProps<"/[lang]/stores">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const { stores } = await getDictionary(lang);
  return { title: `${stores.pageTitle} · Neoflam`, description: stores.subtitle };
}

/** Finder for the partner shops that sell Neoflam, a page of its own like Nike's "Find a Store" (nike.com/retail). */
export default async function StoresPage({ params }: PageProps<"/[lang]/stores">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const [dict, stores] = await Promise.all([getDictionary(lang), getStores()]);

  return (
    <main id="main">
      <StoreFinder stores={stores} t={dict.stores} lang={lang} />
    </main>
  );
}
