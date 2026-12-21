import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "@/i18n/config";
import { delivery } from "@/data/help/service";
import { getStores } from "@/lib/stores";
import { ServicePage } from "@/components/help/service-page";

export async function generateMetadata({ params }: PageProps<"/[lang]/delivery">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  return { title: `${delivery[lang].title} · Neoflam`, description: delivery[lang].intro };
}

/** Delivery and pickup terms (was a link to neoflam.uz/{lang}/delivery). */
export default async function DeliveryPage({ params }: PageProps<"/[lang]/delivery">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  // Pickup is from the Tashkent stores; count them from the live store list.
  const stores = await getStores();
  const tashkent = stores.filter((s) => s.city.en === "Tashkent").length;
  return <ServicePage page={delivery[lang]} lang={lang} storeCount={tashkent} />;
}
