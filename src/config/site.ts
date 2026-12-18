/**
 * Single place for facts about the Uzbekistan branch.
 * Values wrapped in {{ }} are placeholders: replace them with confirmed details
 * before the site goes live. Nothing here should be guessed.
 */
import type { Locale } from "@/i18n/config";

export type Store = {
  id: string;
  /** "main" and "regional" label the two Tashkent stores. */
  kind: "main" | "regional" | null;
  city: Record<Locale, string>;
  name: string;
  address: string;
  hours: string;
  phone: string;
  /** Google or Yandex Maps link. Leave null until the address is confirmed. */
  mapUrl: string | null;
  /**
   * Map pin. Currently the city centre (approximate); replace with the exact
   * store coordinates once confirmed. null hides the pin.
   */
  lat: number | null;
  lng: number | null;
};

/** Fallback store list. Used when Supabase is not configured. */
export const stores: Store[] = [
  {
    id: "tashkent-main",
    kind: "main",
    city: { uz: "Toshkent", ru: "Ташкент", en: "Tashkent" },
    name: "Neoflam",
    address: "Shayxontohur tumani, Amir Temur ko'chasi, 108-uy",
    hours: "10:00 – 20:00",
    phone: "{{+998 phone}}",
    mapUrl: null,
    // Approximate: Tashkent City area. Replace with the exact store location.
    lat: 41.3138,
    lng: 69.2486,
  },
  {
    id: "tashkent-regional",
    kind: "regional",
    city: { uz: "Toshkent", ru: "Ташкент", en: "Tashkent" },
    name: "Neoflam",
    address: "Amir Temur ko'chasi, 108-uy, Shayxontohur tumani",
    hours: "10:00 – 20:00",
    phone: "{{+998 phone}}",
    mapUrl: null,
    // Approximate: Tashkent centre, placed apart from the main store. Replace with the exact store location.
    lat: 41.3111,
    lng: 69.2797,
  },
  {
    id: "samarkand",
    kind: null,
    city: { uz: "Samarqand", ru: "Самарканд", en: "Samarkand" },
    name: "Neoflam",
    address: "Islom Karimov ko'chasi, 1-uy",
    hours: "10:00 – 20:00",
    phone: "{{+998 phone}}",
    mapUrl: null,
    lat: 39.6542,
    lng: 66.9597,
  },
  {
    id: "namangan",
    kind: null,
    city: { uz: "Namangan", ru: "Наманган", en: "Namangan" },
    name: "Neoflam",
    address: "Ohunboboyev ko'chasi, 5-uy",
    hours: "10:00 – 20:00",
    phone: "{{+998 phone}}",
    mapUrl: null,
    lat: 40.9983,
    lng: 71.6726,
  },
];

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
      privacy: "privacy",
      terms: "terms",
      dataPolicy: "data-policy",
      delivery: "delivery",
      returns: "return",
      warranty: "warranty",
    },
  },
} as const;

/** A company or legal page on neoflam.uz, in the visitor's language. */
export const neoflamUzPage = (lang: Locale, page: keyof typeof site.links.pages) =>
  `${site.links.neoflamUz}/${lang}/${site.links.pages[page]}`;
