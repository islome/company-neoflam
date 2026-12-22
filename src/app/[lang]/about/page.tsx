import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Check, Medal, PenNib, ShieldCheck, Timer } from "@phosphor-icons/react/dist/ssr";
import { hasLocale } from "@/i18n/config";
import { about, type ValueKey } from "@/data/help/about";
import { Reveal } from "@/components/ui/reveal";
import { TaglineReveal } from "@/components/home/tagline-reveal";
import heroPhoto from "../../../../public/images/about/about-hero.jpg";
import madePhoto from "../../../../public/images/about/about-production.png";
import { TitleSnow } from "@/components/layout/title-snow";

export async function generateMetadata({ params }: PageProps<"/[lang]/about">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const page = about[lang];
  return { title: `${page.title} · Neoflam`, description: page.intro };
}

const VALUE_ICONS: Record<ValueKey, typeof ShieldCheck> = {
  safety: ShieldCheck,
  design: PenNib,
  durability: Timer,
  quality: Medal,
};

/** About the brand (was a link to neoflam.uz/{lang}/about). Built on the landing-page-design rules. */
export default async function AboutPage({ params }: PageProps<"/[lang]/about">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const page = about[lang];

  return (
    <main id="main">
      {/* Hero: copy on the left, the photo's cookware on the right; stacked on phones */}
      <section aria-labelledby="about-title" className="mx-auto max-w-screen-xl px-4 pt-10 sm:px-6 lg:px-12">
        <div className="grid overflow-hidden rounded-3xl bg-[#ece4df] lg:grid-cols-2">
          <div className="p-6 sm:p-12 lg:py-24">
            <p className="caption-3 text-ink-soft uppercase">{page.eyebrow}</p>
            <h1 id="about-title" className="heading-3 lg:heading-2 hero-gradient relative mt-3 max-w-[680px] pb-1">
              {page.title}
              <TitleSnow />
            </h1>
            <p className="body-3 mt-6 max-w-[680px] text-ink-soft">{page.intro}</p>
          </div>
          <div className="relative aspect-[4/3] lg:aspect-auto">
            <Image
              src={heroPhoto}
              alt={page.heroAlt}
              fill
              preload
              placeholder="blur"
              sizes="(max-width: 1024px) 100vw, 640px"
              className="object-cover object-[60%_center]"
            />
          </div>
        </div>
      </section>

      <Reveal className="mx-auto mt-16 grid max-w-screen-xl gap-6 px-4 sm:px-6 md:grid-cols-2 lg:px-12">
        {page.story.map((p) => (
          <p key={p} className="title-2 text-ink">
            {p}
          </p>
        ))}
      </Reveal>

      <div className="mt-24">
        <TaglineReveal lines={page.tagline} />
      </div>

      <section aria-labelledby="made-title" className="mx-auto mt-24 max-w-screen-xl px-4 sm:px-6 lg:px-12">
        <Reveal className="grid items-center gap-12 lg:grid-cols-2">
          <div className="relative aspect-[1018/541] overflow-hidden rounded-3xl bg-mist">
            <Image
              src={madePhoto}
              alt={page.made.imageAlt}
              fill
              placeholder="blur"
              sizes="(max-width: 1024px) 100vw, 620px"
              className="object-cover"
            />
          </div>
          <div>
            <p className="caption-3 text-ink-soft uppercase">{page.made.eyebrow}</p>
            <h2 id="made-title" className="heading-4 mt-3 text-ink">
              {page.made.title}
            </h2>
            <p className="body-3 mt-4 text-ink-soft">{page.made.body}</p>
            <ul className="mt-8 flex flex-col gap-3">
              {page.made.points.map((point) => (
                <li key={point} className="body-2 flex items-center gap-3 text-ink">
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-ink text-white" aria-hidden>
                    <Check weight="bold" className="size-3" />
                  </span>
                  {point}
                </li>
              ))}
            </ul>
          </div>
        </Reveal>
      </section>

      <section aria-labelledby="values-title" className="mx-auto mt-24 max-w-screen-xl px-4 sm:px-6 lg:px-12">
        <Reveal>
          <p className="caption-3 text-ink-soft uppercase">{page.values.eyebrow}</p>
          <h2 id="values-title" className="heading-4 mt-3 text-ink">
            {page.values.title}
          </h2>
          <p className="body-3 mt-4 max-w-[680px] text-ink-soft">{page.values.intro}</p>
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {(Object.keys(VALUE_ICONS) as ValueKey[]).map((key) => {
              const Icon = VALUE_ICONS[key];
              const value = page.values.items[key];
              return (
                <li key={key} className="flex flex-col rounded-3xl bg-mist p-6">
                  <span className="flex size-12 items-center justify-center rounded-full bg-white text-ink" aria-hidden>
                    <Icon weight="regular" className="size-6" />
                  </span>
                  <h3 className="heading-6 mt-8 text-ink">{value.title}</h3>
                  <p className="body-3 mt-2 text-ink-soft">{value.body}</p>
                </li>
              );
            })}
          </ul>
        </Reveal>
      </section>

      <section aria-labelledby="about-cta" className="mx-auto mt-24 max-w-screen-xl px-4 pb-24 sm:px-6 lg:px-12">
        <Reveal className="flex flex-col items-start gap-6 rounded-3xl bg-ink p-8 text-white sm:p-12 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-[680px]">
            <h2 id="about-cta" className="heading-4">
              {page.cta.title}
            </h2>
            <p className="body-3 mt-3 text-white/70">{page.cta.body}</p>
          </div>
          <Link
            href={`/${lang}/products`}
            className="button-md inline-flex shrink-0 items-center gap-2 rounded-full bg-white px-3 py-2 text-ink transition-opacity duration-300 hover:opacity-80 focus-visible:outline-white active:scale-[0.98]"
          >
            {page.cta.button}
            <ArrowRight weight="bold" className="size-4" aria-hidden />
          </Link>
        </Reveal>
      </section>
    </main>
  );
}
