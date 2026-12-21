import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "@/i18n/config";
import { dataPolicy } from "@/data/legal/data-policy";
import { LegalPage } from "@/components/legal/legal-page";

export async function generateMetadata({ params }: PageProps<"/[lang]/data-policy">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const doc = dataPolicy[lang];
  return { title: `${doc.title} · Neoflam`, description: doc.intro.split("\n\n")[0] };
}

/** Personal data processing policy, on this site (was a link to neoflam.uz/{lang}/data-policy). */
export default async function Page({ params }: PageProps<"/[lang]/data-policy">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  return <LegalPage doc={dataPolicy[lang]} lang={lang} />;
}
