import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { getProducts } from "@/lib/catalog/products";
import { getStores } from "@/lib/stores";
import { CheckoutView } from "@/components/checkout/checkout-view";

export async function generateMetadata({ params }: PageProps<"/[lang]/checkout">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const { checkout } = await getDictionary(lang);
  return { title: `${checkout.title} · Neoflam`, robots: { index: false } };
}

export default async function CheckoutPage({ params }: PageProps<"/[lang]/checkout">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const [dict, products, stores] = await Promise.all([getDictionary(lang), getProducts(), getStores()]);

  return (
    <main id="main">
      <CheckoutView
        products={products}
        stores={stores}
        lang={lang}
        t={dict.checkout}
        shopT={dict.shop}
        catalog={dict.catalog}
        detail={dict.detail}
        storesT={dict.stores}
      />
    </main>
  );
}
