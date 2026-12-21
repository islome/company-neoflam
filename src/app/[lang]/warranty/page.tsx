import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "@/i18n/config";
import { warranty } from "@/data/help/service";
import { ServicePage } from "@/components/help/service-page";

export async function generateMetadata({ params }: PageProps<"/[lang]/warranty">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  return { title: `${warranty[lang].title} · Neoflam`, description: warranty[lang].intro };
}

/** Warranty terms (was a link to neoflam.uz/{lang}/warranty). */
export default async function WarrantyPage({ params }: PageProps<"/[lang]/warranty">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  return <ServicePage page={warranty[lang]} lang={lang} />;
}
