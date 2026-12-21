import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "@/i18n/config";
import { returns } from "@/data/help/service";
import { ServicePage } from "@/components/help/service-page";

export async function generateMetadata({ params }: PageProps<"/[lang]/returns">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  return { title: `${returns[lang].title} · Neoflam`, description: returns[lang].intro };
}

/** Return terms (was a link to neoflam.uz/{lang}/return). */
export default async function ReturnsPage({ params }: PageProps<"/[lang]/returns">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  return <ServicePage page={returns[lang]} lang={lang} />;
}
