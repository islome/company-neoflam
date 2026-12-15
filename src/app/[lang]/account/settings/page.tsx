import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { getStores } from "@/lib/stores";
import { SettingsView } from "@/components/account/settings-view";

export async function generateMetadata({ params }: PageProps<"/[lang]/account/settings">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const { account } = await getDictionary(lang);
  return { title: `${account.tabs.settings} · Neoflam`, robots: { index: false } };
}

export default async function AccountSettingsPage({ params }: PageProps<"/[lang]/account/settings">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const [dict, stores] = await Promise.all([getDictionary(lang), getStores()]);
  return <SettingsView lang={lang} stores={stores} t={dict.account} shop={dict.shop} storesT={dict.stores} />;
}
