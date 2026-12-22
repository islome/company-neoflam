import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "@phosphor-icons/react/dist/ssr";
import { hasLocale, locales } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { getCollections } from "@/lib/catalog/collections";
import { formatPrice } from "@/lib/catalog/format-price";
import { ProductCard } from "@/components/catalog/product-card";
import { countLabel } from "@/lib/catalog/collection-label";
import { Reveal } from "@/components/ui/reveal";
import { CollectionsCarousel } from "@/components/home/collections-carousel";
import { TitleSnow } from "@/components/layout/title-snow";

/** Cache Components needs one slug at build time; with no collections this placeholder 404s (see products/[slug]). */
const PLACEHOLDER_SLUG = "__placeholder__";

export async function generateStaticParams() {
  // Any name will do here: only the web addresses are used.
  const slugs = (await getCollections(1, "Sets")).map((c) => c.slug);
  return locales.flatMap((lang) => (slugs.length ? slugs : [PLACEHOLDER_SLUG]).map((slug) => ({ lang, slug })));
}

async function load(params: PageProps<"/[lang]/collections/[slug]">["params"]) {
  const { lang, slug } = await params;
  if (!hasLocale(lang)) notFound();
  const { collections: t } = await getDictionary(lang);
  const collections = await getCollections(1, t.setsName);
  const collection = collections.find((c) => c.slug === slug);
  if (!collection) notFound();
  return { lang, collection, collections };
}

export async function generateMetadata({ params }: PageProps<"/[lang]/collections/[slug]">): Promise<Metadata> {
  const { lang, collection } = await load(params);
  const { collections: t } = await getDictionary(lang);
  const description = t.pageDescription.replace("{name}", collection.name);
  return {
    title: `${collection.name} · ${t.pageEyebrow} · Neoflam`,
    description,
    alternates: { canonical: `/${lang}/collections/${collection.slug}` },
    openGraph: { title: collection.name, description, images: collection.images[0] ? [{ url: collection.images[0] }] : [] },
  };
}

export default function CollectionPage({ params }: PageProps<"/[lang]/collections/[slug]">) {
  // The slug is URL data, so the collection streams in behind a skeleton shaped like the page.
  return (
    <Suspense fallback={<CollectionSkeleton />}>
      <Collection params={params} />
    </Suspense>
  );
}

async function Collection({ params }: { params: PageProps<"/[lang]/collections/[slug]">["params"] }) {
  const { lang, collection, collections } = await load(params);
  const { collections: t, catalog } = await getDictionary(lang);
  const others = collections.filter((c) => c.slug !== collection.slug && c.count >= 2);

  return (
    <main id="main" className="mx-auto max-w-screen-2xl px-4 pb-24 sm:px-6 lg:px-12">
      <Reveal className="pt-8 pb-12 lg:pt-12">
        <Link
          href={`/${lang}#collections`}
          className="body-6 inline-flex items-center gap-2 text-ink-soft transition-colors duration-300 hover:text-ink"
        >
          <ArrowLeft weight="bold" className="size-4" />
          {t.all}
        </Link>
        <p className="caption-3 mt-8 text-brand">{t.pageEyebrow}</p>
        <h1 className="heading-3 md:heading-2 relative mt-4 text-ink">
          {collection.name}
          <TitleSnow />
        </h1>
        <p className="body-3 mt-4 text-ink-soft">
          {countLabel(collection.count, t)}
          {collection.fromPrice !== null && (
            <> · {t.from.replace("{price}", formatPrice(collection.fromPrice, catalog))}</>
          )}
        </p>
      </Reveal>

      <ul className="grid grid-cols-2 gap-x-3 gap-y-12 lg:grid-cols-3">
        {collection.products.map((p, i) => (
          <li key={p.slug}>
            <ProductCard product={p} t={catalog} lang={lang} preload={i < 3} />
          </li>
        ))}
      </ul>

      {others.length > 0 && (
        <div className="mt-32 lg:mt-40">
          <CollectionsCarousel
            id="other-collections"
            heading={t.others}
            contained={false}
            autoplay={false}
            collections={others.map(({ slug, name, images, count, fromPrice }) => ({ slug, name, images, count, fromPrice }))}
            t={t}
            catalogT={catalog}
            lang={lang}
          />
        </div>
      )}
    </main>
  );
}

function CollectionSkeleton() {
  const block = "animate-pulse rounded-lg bg-mist";
  return (
    <main id="main" aria-busy="true" className="mx-auto max-w-screen-2xl px-4 pb-24 sm:px-6 lg:px-12">
      <div className="flex flex-col gap-4 pt-8 pb-12 lg:pt-12">
        <div className={`${block} h-4 w-32`} />
        <div className={`${block} mt-6 h-4 w-24`} />
        <div className={`${block} h-12 w-64`} />
        <div className={`${block} h-5 w-48`} />
      </div>
      <div className="grid grid-cols-2 gap-x-3 gap-y-12 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className={`${block} aspect-square`} />
        ))}
      </div>
    </main>
  );
}
