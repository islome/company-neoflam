import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { getProducts } from "@/lib/catalog/products";
import { getCollections } from "@/lib/catalog/collections";
import { ProfileView, type KitchenCollection, type KitchenProduct } from "@/components/account/profile-view";

export async function generateMetadata({ params }: PageProps<"/[lang]/account">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const { account } = await getDictionary(lang);
  return { title: `${account.title} · Neoflam`, robots: { index: false } };
}

export default async function AccountPage({ params }: PageProps<"/[lang]/account">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const [dict, products, groups] = await Promise.all([getDictionary(lang), getProducts(), getCollections()]);

  // Only what the kitchen tiles need goes to the browser.
  const collections: KitchenCollection[] = groups.map((c) => ({
    slug: c.slug,
    name: c.name,
    image: c.images[0] ?? null,
    count: c.count,
  }));
  const collectionOf = new Map(groups.flatMap((c) => c.products.map((p) => [p.slug, c.slug] as const)));
  const items: KitchenProduct[] = products.map((p) => ({
    slug: p.slug,
    name: p.name,
    image: p.image,
    collection: collectionOf.get(p.slug) ?? null,
  }));

  return (
    <ProfileView lang={lang} t={dict.account} collectionsT={dict.collections} collections={collections} products={items} />
  );
}
