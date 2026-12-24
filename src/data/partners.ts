/**
 * Partner shops in Tashkent that sell Neoflam, shown on /[lang]/stores and offered as
 * pickup points in the bag and checkout. Read them through getStores() (lib/stores.ts).
 * Source: "Neoflam-Toshkent-hamkorlar-lokatsiya-2026-12-24.xlsx" (names, addresses, exact coordinates).
 *
 * Left out on purpose, because the sheet says they do not sell Neoflam right now:
 *   Kaya Home, Toshko‘cha ko‘chasi 144B (41.328238, 69.213500): work stopped
 *   Galmart, Tashkent City Mall, Botir Zokirov ko‘chasi 7 (41.315313, 69.253034): still negotiating, no goods yet
 * The sheet has no opening hours, so none are shown.
 */
import type { Store } from "@/config/site";
import type { Locale } from "@/i18n/config";

type Text = Record<Locale, string>;

const same = (s: string): Text => ({ uz: s, ru: s, en: s });

const tashkent: Text = { uz: "Toshkent", ru: "Ташкент", en: "Tashkent" };

const list: Omit<Store, "city" | "hours">[] = [
  {
    id: "art-home",
    name: "Art Home",
    branch: null,
    address: { uz: "Qurilish ko‘chasi, 9", ru: "ул. Курилиш, 9", en: "9 Qurilish Street" },
    lat: 41.303889,
    lng: 69.21463,
  },
  {
    id: "modern",
    name: "Modern",
    branch: null,
    address: {
      uz: "Markaz 4, 3-uy oldida, A. Qodiriy ko‘chasi",
      ru: "Центр-4, перед домом 3, ул. А. Кадыри",
      en: "Markaz 4, in front of building 3, A. Qodiriy Street",
    },
    lat: 41.321394,
    lng: 69.276639,
  },
  {
    id: "asia-home",
    name: "Asia Home",
    branch: null,
    address: {
      uz: "Alfraganus savdo markazi, Qo‘shko‘prik ko‘chasi, 30",
      ru: "ТЦ Alfraganus, ул. Кушкуприк, 30",
      en: "Alfraganus shopping centre, 30 Qo‘shko‘prik Street",
    },
    lat: 41.289373,
    lng: 69.295179,
  },
  {
    id: "velano",
    name: "Velano",
    branch: null,
    address: {
      uz: "Kichik halqa yo‘li, Zafarobod",
      ru: "Малая кольцевая дорога, Зафарабад",
      en: "Small Ring Road, Zafarobod",
    },
    lat: 41.330319,
    lng: 69.197488,
  },
  {
    id: "burchak-oloy",
    name: "Burchak",
    branch: { uz: "Oloy", ru: "Алайский", en: "Oloy" },
    address: { uz: "Oloy bozori, tupik 59/7", ru: "Алайский базар, тупик 59/7", en: "Oloy Bazaar, blind alley 59/7" },
    lat: 41.319691,
    lng: 69.287376,
  },
  {
    id: "burchak-gospitalniy",
    name: "Burchak",
    branch: { uz: "Gospitalniy", ru: "Госпитальный", en: "Gospitalny" },
    address: { uz: "Fidokor ko‘chasi, 7/7", ru: "ул. Фидокор, 7/7", en: "7/7 Fidokor Street" },
    lat: 41.295119,
    lng: 69.274025,
  },
  {
    id: "kazan",
    name: "Kazan",
    branch: null,
    address: {
      uz: "Qorasaroy ko‘chasi, Kichik halqa yo‘li, 52/1",
      ru: "ул. Карасарай, Малая кольцевая дорога, 52/1",
      en: "Qorasaroy Street, 52/1 Small Ring Road",
    },
    lat: 41.348143,
    lng: 69.241312,
  },
  {
    id: "asia-posuda",
    name: "Asia Posuda",
    branch: null,
    address: { uz: "Parkent ko‘chasi, 229", ru: "ул. Паркентская, 229", en: "229 Parkent Street" },
    lat: 41.310916,
    lng: 69.334555,
  },
  {
    id: "art-house-toytepa",
    name: "Art House",
    branch: { uz: "Toytepa", ru: "Тойтепа", en: "Toytepa" },
    address: { uz: "Toytepa ko‘chasi, 1", ru: "ул. Тойтепа, 1", en: "1 Toytepa Street" },
    lat: 41.304496,
    lng: 69.288763,
  },
  {
    id: "vazzaro",
    name: "Vazzaro",
    branch: null,
    address: { uz: "Sayram ko‘chasi, 1", ru: "ул. Сайрам, 1", en: "1 Sayram Street" },
    lat: 41.327449,
    lng: 69.324894,
  },
  {
    id: "uyda-chimgan",
    name: "Uyda",
    branch: { uz: "Chimgan", ru: "Чимган", en: "Chimgan" },
    address: { uz: "Mirzo Ulug‘bek ko‘chasi, 126/1", ru: "ул. Мирзо Улугбека, 126/1", en: "126/1 Mirzo Ulug‘bek Street" },
    lat: 41.354968,
    lng: 69.356246,
  },
  {
    id: "uyda-shahriston",
    name: "Uyda",
    branch: { uz: "Shahriston", ru: "Шахристан", en: "Shahriston" },
    address: { uz: "Amir Temur ko‘chasi, 129B", ru: "ул. Амира Темура, 129Б", en: "129B Amir Temur Street" },
    lat: 41.355794,
    lng: 69.288122,
  },
  {
    id: "uyda-sergeli",
    name: "Uyda",
    branch: { uz: "Sergeli", ru: "Сергели", en: "Sergeli" },
    address: {
      uz: "Golden Life, Mirzo Tursunzoda ko‘chasi, 14, −1 qavat",
      ru: "Golden Life, ул. Мирзо Турсунзаде, 14, этаж −1",
      en: "Golden Life, 14 Mirzo Tursunzoda Street, floor −1",
    },
    lat: 41.222975,
    lng: 69.208011,
  },
  {
    id: "home-market-samarqand-darvoza",
    name: "Home Market",
    branch: same("Samarqand Darvoza"),
    address: { uz: "Qoratosh ko‘chasi, 5A, −1 qavat", ru: "ул. Караташ, 5А, этаж −1", en: "5A Qoratosh Street, floor −1" },
    lat: 41.316373,
    lng: 69.230347,
  },
  {
    id: "tehnikoff",
    name: "Tehnikoff",
    branch: null,
    address: {
      uz: "Kichik halqa yo‘li, Taxtapul",
      ru: "Малая кольцевая дорога, Тахтапуль",
      en: "Small Ring Road, Taxtapul",
    },
    lat: 41.338047,
    lng: 69.273286,
  },
  {
    id: "madiya",
    name: "Madiya",
    branch: { uz: "Chinni bozor", ru: "Рынок посуды", en: "Tableware market" },
    address: {
      uz: "Abu Saxiy chinni bozori, 2-qator, 89-do‘kon",
      ru: "Рынок посуды Абу Сахий, 2-й ряд, магазин 89",
      en: "Abu Saxiy tableware market, row 2, shop 89",
    },
    lat: 41.241422,
    lng: 69.164995,
  },
  {
    id: "lafelo-qushbegi",
    name: "Lafelo",
    branch: { uz: "Qo‘shbegi", ru: "Кушбеги", en: "Qo‘shbegi" },
    address: { uz: "Qo‘shbegi ko‘chasi, 12", ru: "ул. Кушбеги, 12", en: "12 Qo‘shbegi Street" },
    lat: 41.272189,
    lng: 69.24567,
  },
  {
    id: "lafelo-kokcha",
    name: "Lafelo",
    branch: { uz: "Ko‘kcha", ru: "Кукча", en: "Ko‘kcha" },
    address: { uz: "Beshqayrag‘och ko‘chasi, 11A", ru: "ул. Бешкайрагач, 11А", en: "11A Beshqayrag‘och Street" },
    lat: 41.322472,
    lng: 69.197452,
  },
  {
    id: "nova-posuda",
    name: "Nova Posuda",
    branch: null,
    address: {
      uz: "Yunusobod 7, Mayqo‘rg‘on ko‘chasi, 49",
      ru: "Юнусабад-7, ул. Майкурган, 49",
      en: "Yunusobod 7, 49 Mayqo‘rg‘on Street",
    },
    lat: 41.371047,
    lng: 69.265211,
  },
  {
    id: "home-bazar",
    name: "Home Bazar",
    branch: null,
    address: {
      uz: "Qatortol bozori, Qatortol ko‘chasi, 60",
      ru: "Рынок Катартал, ул. Катартал, 60",
      en: "Qatortol Bazaar, 60 Qatortol Street",
    },
    lat: 41.294013,
    lng: 69.212486,
  },
];

export const partners: Store[] = list.map((p) => ({ ...p, city: tashkent, hours: "" }));

/** "Uyda · Sergeli", or just the name for shops with one location. */
export const storeTitle = (s: Store, lang: Locale) => (s.branch ? `${s.name} · ${s.branch[lang]}` : s.name);
