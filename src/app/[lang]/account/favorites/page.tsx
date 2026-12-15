import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { getProducts } from "@/lib/catalog/products";
import { FavoritesView } from "@/components/shop/favorites-view";

export async function generateMetadata({ params }: PageProps<"/[lang]/account/favorites">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const { shop } = await getDictionary(lang);
  return { title: `${shop.favorites} · Neoflam`, robots: { index: false } };
}

export default async function AccountFavoritesPage({ params }: PageProps<"/[lang]/account/favorites">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const [dict, products] = await Promise.all([getDictionary(lang), getProducts()]);
  return <FavoritesView products={products} lang={lang} t={dict.shop} catalog={dict.catalog} />;
}
