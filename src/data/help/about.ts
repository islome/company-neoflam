/**
 * "About the brand" page. Facts as published on neoflam.uz/{uz,ru,en}/about (December 2026),
 * reworded only where the copy rules ask (no hyphens). Photos are neoflam.uz's own
 * (public/images/about); the hero photo was supplied by the branch.
 */
import type { Locale } from "@/i18n/config";

export type ValueKey = "safety" | "design" | "durability" | "quality";

export type AboutPage = {
  eyebrow: string;
  title: string;
  intro: string;
  heroAlt: string;
  story: string[];
  /** Big statement whose words light up on scroll (landing-page-design B11). */
  tagline: string[];
  made: { eyebrow: string; title: string; body: string; points: string[]; imageAlt: string };
  values: { eyebrow: string; title: string; intro: string; items: Record<ValueKey, { title: string; body: string }> };
  cta: { title: string; body: string; button: string };
};

export const about: Record<Locale, AboutPage> = {
  uz: {
    eyebrow: "Bizning tariximiz",
    title: "Pishirish san’ati, 1990 yildan beri",
    intro:
      "Neoflam Janubiy Koreyada tashkil etilgan va 15 yildan ortiq vaqt ichida dunyodagi eng taniqli keramika idishlar brendlaridan biriga aylandi. Brend 60 dan ortiq mamlakatlarda taqdim etilgan va dizayn uchun xalqaro mukofotlarni qo‘lga kiritgan.",
    heroAlt: "Stol ustida pushti Neoflam tovalari va induksion plita",
    story: [
      "Har bir Neoflam to‘plami brendning o‘z dizayn studiyalarida yaratiladi. Biz koreys ishlab chiqarish sifatini, minimalizm estetikasini va uyda har kuni pishiradiganlar uchun sog‘liq g‘amxo‘rligini birlashtiramiz.",
      "O‘zbekistonda Neoflam rasmiy ravishda Veltrix Global kompaniyasi tomonidan taqdim etilgan. Bu original mahsulot, ishlab chiqaruvchi kafolati va butun mamlakat bo‘ylab xizmatni anglatadi.",
    ],
    tagline: ["Har kunni mazaliroq qilamiz.", "Yaxshi idish pishirishga", "va hayotga munosabatni o‘zgartiradi."],
    made: {
      eyebrow: "Made in Korea",
      title: "Koreys ishlab chiqarishi",
      body: "Barcha Neoflam to‘plamlari brendning Janubiy Koreyadagi o‘z zavodlarida ishlab chiqariladi. Ko‘p bosqichli sifat nazorati va Ecolon qoplamasining o‘z ishlanmasi idishlarning oila uchun xavfsizligini va uzoq xizmat muddatini ta’minlaydi.",
      points: [
        "Ecolon: tabiiy keramika qoplama",
        "PFOA, PFAS, qo‘rg‘oshin va kadmiysiz",
        "Ishlab chiqarishning barcha bosqichlarida sifat nazorati",
        "Xalqaro xavfsizlik sertifikatlari",
      ],
      imageAlt: "Koreys Neoflam idishlari",
    },
    values: {
      eyebrow: "Missiya va qadriyatlar",
      title: "To‘rtta qadriyat",
      intro: "Biz yaxshi idish pishirishga va hayotga munosabatni o‘zgartiradi deb ishonamiz. Shuning uchun to‘rtta qadriyatga e’tibor qaratamiz.",
      items: {
        safety: { title: "Xavfsizlik", body: "PFOA, PFAS, qo‘rg‘oshin va kadmiysiz Ecolon keramika qoplamasi." },
        design: { title: "Dizayn", body: "Toza shakllar, o‘ylangan ergonomika va iliq palitra." },
        durability: { title: "Uzoq muddatlilik", body: "Mustahkam quyma alyuminiy va ko‘p qatlamli keramika." },
        quality: { title: "Sifat", body: "Xalqaro sertifikatlar bilan Janubiy Koreyada ishlab chiqarish." },
      },
    },
    cta: {
      title: "Neoflam olamini kashf eting",
      body: "To‘plamlarni o‘rganing va yillar davomida sizni xursand qiladigan idishni tanlang.",
      button: "Katalogga o‘tish",
    },
  },
  ru: {
    eyebrow: "Наша история",
    title: "Искусство готовить, с 1990 года",
    intro:
      "Neoflam основан в Южной Корее и за более чем 15 лет стал одним из узнаваемых брендов керамической посуды в мире. Бренд представлен в более чем 60 странах и получил международные премии за дизайн.",
    heroAlt: "Розовые сковороды Neoflam и индукционная плита на столе",
    story: [
      "Каждая коллекция Neoflam создаётся в собственных студиях дизайна бренда. Мы соединяем корейское качество производства, эстетику минимализма и заботу о здоровье для тех, кто готовит дома каждый день.",
      "В Узбекистане Neoflam официально представлен компанией Veltrix Global. Это означает оригинальную продукцию, гарантию производителя и сервис на территории всей страны.",
    ],
    tagline: ["Делаем каждый день вкуснее.", "Хорошая посуда меняет", "отношение к готовке и к жизни."],
    made: {
      eyebrow: "Made in Korea",
      title: "Корейское производство",
      body: "Все коллекции Neoflam производятся на собственных заводах бренда в Южной Корее. Многоступенчатый контроль качества и собственная разработка покрытия Ecolon обеспечивают безопасность посуды для семьи и долгий срок службы.",
      points: [
        "Ecolon: натуральное керамическое покрытие",
        "Без PFOA, PFAS, свинца и кадмия",
        "Контроль качества на всех этапах производства",
        "Международные сертификаты безопасности",
      ],
      imageAlt: "Корейская посуда Neoflam",
    },
    values: {
      eyebrow: "Миссия и ценности",
      title: "Четыре ценности",
      intro: "Мы верим, что хорошая посуда меняет отношение к готовке и к жизни. Поэтому фокусируемся на четырёх ценностях.",
      items: {
        safety: { title: "Безопасность", body: "Керамическое покрытие Ecolon без PFOA, PFAS, свинца и кадмия." },
        design: { title: "Дизайн", body: "Чистые формы, продуманная эргономика и тёплая палитра." },
        durability: { title: "Долговечность", body: "Прочный литой алюминий и многослойная керамика." },
        quality: { title: "Качество", body: "Производство в Южной Корее с международными сертификатами." },
      },
    },
    cta: {
      title: "Откройте мир Neoflam",
      body: "Изучите коллекции и выберите посуду, которая будет радовать вас годами.",
      button: "Перейти в каталог",
    },
  },
  en: {
    eyebrow: "Our story",
    title: "The art of cooking, since 1990",
    intro:
      "Neoflam was founded in South Korea and, over more than 15 years, has become one of the recognizable ceramic cookware brands in the world. The brand is present in more than 60 countries and has received international design awards.",
    heroAlt: "Pink Neoflam frying pans and an induction hob on a table",
    story: [
      "Every Neoflam collection is created in the brand's own design studios. We combine Korean manufacturing quality, the aesthetics of minimalism and care for health for those who cook at home every day.",
      "In Uzbekistan, Neoflam is officially represented by Veltrix Global. This means original products, a manufacturer's warranty and service throughout the country.",
    ],
    tagline: ["Making every day tastier.", "Good cookware changes the way", "you cook and live."],
    made: {
      eyebrow: "Made in Korea",
      title: "Korean manufacturing",
      body: "All Neoflam collections are made at the brand's own factories in South Korea. Quality control at every stage and the brand's own Ecolon coating keep the cookware safe for your family and make it last.",
      points: [
        "Ecolon: a natural ceramic coating",
        "Without PFOA, PFAS, lead and cadmium",
        "Quality control at all stages of production",
        "International safety certificates",
      ],
      imageAlt: "Korean Neoflam cookware",
    },
    values: {
      eyebrow: "Mission and values",
      title: "Four values",
      intro: "We believe that good cookware changes the way you cook and live. That is why we focus on four values.",
      items: {
        safety: { title: "Safety", body: "Ecolon ceramic coating without PFOA, PFAS, lead and cadmium." },
        design: { title: "Design", body: "Clean shapes, thoughtful ergonomics and a warm palette." },
        durability: { title: "Durability", body: "Sturdy cast aluminum and multilayer ceramics." },
        quality: { title: "Quality", body: "Manufactured in South Korea with international certificates." },
      },
    },
    cta: {
      title: "Discover the world of Neoflam",
      body: "Explore the collections and choose cookware that will delight you for years.",
      button: "Go to catalog",
    },
  },
};
