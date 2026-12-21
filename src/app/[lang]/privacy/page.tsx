import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "@/i18n/config";
import { privacy } from "@/data/legal/privacy";
import { LegalPage } from "@/components/legal/legal-page";

export async function generateMetadata({ params }: PageProps<"/[lang]/privacy">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const doc = privacy[lang];
  return { title: `${doc.title} · Neoflam`, description: doc.intro.split("\n\n")[0] };
}

/** Privacy and cookie policy, on this site (was a link to neoflam.uz/{lang}/privacy). */
export default async function Page({ params }: PageProps<"/[lang]/privacy">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  return <LegalPage doc={privacy[lang]} lang={lang} />;
}
