import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "@/i18n/config";
import { terms } from "@/data/legal/terms";
import { LegalPage } from "@/components/legal/legal-page";

export async function generateMetadata({ params }: PageProps<"/[lang]/terms">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const doc = terms[lang];
  return { title: `${doc.title} · Neoflam`, description: doc.intro.split("\n\n")[0] };
}

/** Public offer (terms of sale), on this site (was a link to neoflam.uz/{lang}/terms). */
export default async function Page({ params }: PageProps<"/[lang]/terms">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  return <LegalPage doc={terms[lang]} lang={lang} />;
}
