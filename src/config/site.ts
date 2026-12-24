/**
 * Single place for facts about the Uzbekistan branch.
 * Values wrapped in {{ }} are placeholders: replace them with confirmed details
 * before the site goes live. Nothing here should be guessed.
 */
import type { Locale } from "@/i18n/config";

/** A shop that sells Neoflam and hands out site orders. The list is in src/data/partners.ts. */
export type Store = {
  id: string;
  name: string;
  /** Branch name, for shops with more than one location. */
  branch: Record<Locale, string> | null;
  city: Record<Locale, string>;
  address: Record<Locale, string>;
  /** "10:00 – 20:00", or "" while unknown (then no hours are shown). */
  hours: string;
  /** Exact map pin. null hides the pin. */
  lat: number | null;
  lng: number | null;
};

export const site = {
  name: "Neoflam Uzbekistan",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",

  /**
   * Office contacts, from https://neoflam.uz/en/contacts (December 2026). The written address and the office
   * hours are in the dictionaries (footer.address, footer.hours) because they differ by language.
   */
  branch: {
    phone: "+998 33 455 50 50",
    phoneHref: "tel:+998334555050",
    email: "neoflamuzbekistan@gmail.com",
    map: "https://maps.google.com/?q=Tashkent+Buyuk+Ipak+Yuli+47",
  },


  media: {
    /**
     * Hero motion. Drop a Higgsfield AI export (mp4/webm) URL here and the hero
     * plays it in place of the hero product photo. Leave null to show the photo.
     */
    heroVideo: process.env.NEXT_PUBLIC_HERO_VIDEO_URL ?? null,
    // dnt=1: Vimeo sets no tracking cookies and records no viewing stats for visitors.
    brandFilm: "https://player.vimeo.com/video/893634142?h=07428c3f3a&autoplay=1&dnt=1",
    brandFilmCover: "https://neoflam.com/en/img/mov_cover.jpg",
  },

  links: {
    /** Where the small logo in the top bar leads. Empty for now: the logo shows without a link. */
    global: null as string | null,
    /** Neoflam Uzbekistan's own accounts, as linked from neoflam.uz. (Its YouTube link was dead, so none.) */
    social: {
      instagram: "https://www.instagram.com/neoflam_uzbekistan/",
      telegram: "https://t.me/neoflam_uz",
      facebook: "https://www.facebook.com/profile.php?id=61581629557742",
    },
    /**
     * Company and legal pages that live on neoflam.uz, linked in the visitor's language
     * (`${neoflamUz}/${lang}/${path}`). Move a page here and point its link at it when this site gets its own.
     */
    neoflamUz: "https://neoflam.uz",
    pages: {
      certificates: "certificates",
      blog: "blog",
      partners: "partners",
    },
  },
} as const;

/** A company or legal page on neoflam.uz, in the visitor's language. */
export const neoflamUzPage = (lang: Locale, page: keyof typeof site.links.pages) =>
  `${site.links.neoflamUz}/${lang}/${site.links.pages[page]}`;
