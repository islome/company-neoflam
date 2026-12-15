import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "@phosphor-icons/react/dist/ssr";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/uz";
import type { Offer } from "@/data/catalog";
import { offerUntil } from "./offer-bits";

/**
 * One offer as a wide card: campaign photo on one side, title, text, end date and a button on the other.
 * Used for the home page banner and on the offers page.
 */
export function OfferFeature({
  offer,
  href,
  t,
  catalogT,
  lang,
  headingLevel = 2,
  id,
  more,
  preload,
  image = offer.bannerImage,
  portrait = false,
  title = offer.title[lang],
  text = offer.text[lang],
}: {
  offer: Offer;
  /** Where the main button leads: the product when the offer has one, otherwise the offers page. */
  href: string;
  t: Dictionary["offers"];
  catalogT: Dictionary["catalog"];
  lang: Locale;
  headingLevel?: 2 | 3;
  id?: string;
  /** Second link, e.g. to the offers page. */
  more?: { href: string; label: string };
  preload?: boolean;
  /** Photo to show; the home banner's by default. */
  image?: string | null;
  /**
   * Offers page look: no coloured panel, a smaller 3:4 photo with square corners (like the product photos
   * below it) next to the text. Otherwise the home banner look: a rounded panel with the photo filling one half.
   */
  portrait?: boolean;
  title?: string;
  text?: string;
}) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  const until = offerUntil(offer.endsAt, catalogT, lang);

  return (
    <article
      className={
        portrait
          ? "grid items-center gap-8 md:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] md:gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:gap-20"
          : "grid overflow-hidden rounded-3xl bg-[#f6efe4] md:grid-cols-2"
      }
    >
      {image && (
        <Link
          href={href}
          tabIndex={-1}
          aria-hidden
          className={`relative block overflow-hidden md:order-2 ${portrait ? "aspect-[3/4] bg-mist" : "aspect-square md:aspect-auto md:min-h-[30rem]"}`}
        >
          <Image
            src={image}
            alt=""
            fill
            preload={preload}
            sizes={portrait ? "(min-width: 1024px) 416px, (min-width: 768px) 352px, 100vw" : "(min-width: 768px) 50vw, 100vw"}
            className="object-cover transition-transform duration-700 hover:scale-[1.02]"
          />
        </Link>
      )}
      <div
        className={`flex flex-col justify-center ${portrait ? "md:max-w-lg" : "p-6 sm:p-10 lg:p-16"} ${image ? "" : "md:col-span-2"}`}
      >
        <p className="caption-3 text-brand">
          {t.eyebrow}
          {until && <span className="text-ink-soft"> · {until}</span>}
        </p>
        <Heading id={id} className="heading-4 md:heading-3 mt-4 text-ink">
          {title}
        </Heading>
        {text && <p className="body-3 mt-4 max-w-md text-ink-soft">{text}</p>}
        <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
          <Link
            href={href}
            className="button-md group inline-flex items-center justify-center gap-2 rounded-full bg-brand px-6 py-3 text-white transition-[background-color,transform] duration-300 hover:bg-brand-deep active:scale-[0.98]"
          >
            {t.cta}
            <ArrowRight weight="bold" className="size-4 transition-transform duration-300 group-hover:translate-x-0.5" />
          </Link>
          {more && (
            <Link href={more.href} className="button-sm rounded-sm text-ink underline-offset-4 hover:underline">
              {more.label}
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}
