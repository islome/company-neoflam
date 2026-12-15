import { notFound } from "next/navigation";
import { hasLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { AccountTabs } from "@/components/account/account-tabs";

/** Profile section: the tabs stay put while their pages change below. */
export default async function AccountLayout({ params, children }: LayoutProps<"/[lang]/account">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const { account } = await getDictionary(lang);

  return (
    <main id="main">
      <AccountTabs lang={lang} t={account.tabs} />
      {children}
    </main>
  );
}
