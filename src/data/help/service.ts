/**
 * Delivery, returns and warranty pages. Facts as published on neoflam.uz/{uz,ru,en}/delivery, /return and /warranty
 * (December 2026). The contact step uses this site's branch phone and email (config/site.ts)
 * in place of the old ones on neoflam.uz. In text, {phone} and {email} become tappable links.
 */
import type { Locale } from "@/i18n/config";

export type Fact = { label: string; value: string };
export type Step = { title: string; body: string };
export type ServiceCard = { title: string; body: string; facts: Fact[]; storesLink?: string };

export type ServicePage = {
  title: string;
  intro: string;
  /** Big figures at the top. */
  stats?: Fact[];
  cards?: ServiceCard[];
  /** Numbered conditions. */
  conditions?: { title: string; items: string[] };
  /** What a warranty covers and what it does not. */
  coverage?: { covered: { title: string; items: string[] }; excluded: { title: string; items: string[] } };
  steps: { title: string; items: Step[] };
  note?: { title: string; body: string };
  /** Cross link to the sibling page. */
  more: { label: string; href: "delivery" | "returns" | "warranty" };
};

/** Placeholder in the pickup card for the number of Tashkent stores, filled from the store list. */
export const STORE_COUNT = "{stores}";

export const delivery: Record<Locale, ServicePage> = {
  uz: {
    title: "Yetkazib berish",
    intro: "Kuryer eshikkacha olib keladi yoki buyurtmani do‘kondan o‘zingiz olib ketasiz.",
    cards: [
      {
        title: "Kuryer yetkazib berish",
        body: "Sizga qulay vaqtda eshikkacha kuryer yetkazib berishi. Olib olganda karta orqali to‘lash mumkin.",
        facts: [
          { label: "Toshkent bo‘ylab", value: "30 000 so‘mdan" },
          { label: "Bepul", value: "1 500 000 so‘mdan" },
          { label: "Muddat (Toshkent)", value: "1–2 kun" },
          { label: "Hududlar", value: "3–5 kun" },
        ],
      },
      {
        title: "Olib ketish",
        body: "Buyurtmani Toshkentdagi istalgan Neoflam firma do‘konidan bepul olib keting.",
        facts: [
          { label: "Narxi", value: "Bepul" },
          { label: "Tayyorlik", value: "2 soat ichida" },
          { label: "Saqlash", value: "3 kun" },
          { label: "Do‘konlar", value: `${STORE_COUNT} ta nuqta` },
        ],
        storesLink: "Do‘konlarni ko‘rish",
      },
    ],
    steps: {
      title: "Bu qanday ishlaydi",
      items: [
        { title: "Buyurtma", body: "Siz saytda yoki telefon orqali buyurtma berasiz." },
        { title: "Tasdiqlash", body: "Menejer tasdiqlash uchun siz bilan bog‘lanadi." },
        { title: "Jo‘natish", body: "Buyurtma kuryerga topshiriladi yoki berishga tayyorlanadi." },
        { title: "Qabul qilish", body: "Siz buyurtmani qulay vaqtda olasiz." },
      ],
    },
    more: { label: "Qaytarish shartlari", href: "returns" },
  },
  ru: {
    title: "Доставка",
    intro: "Курьер привезёт заказ до двери, или заберите его сами в магазине.",
    cards: [
      {
        title: "Курьерская доставка",
        body: "Доставка курьером до двери в удобное для вас время. Возможна оплата картой при получении.",
        facts: [
          { label: "По Ташкенту", value: "от 30 000 сум" },
          { label: "Бесплатно", value: "от 1 500 000 сум" },
          { label: "Срок (Ташкент)", value: "1–2 дня" },
          { label: "Регионы", value: "3–5 дней" },
        ],
      },
      {
        title: "Самовывоз",
        body: "Заберите заказ из любого фирменного магазина Neoflam в Ташкенте бесплатно.",
        facts: [
          { label: "Стоимость", value: "Бесплатно" },
          { label: "Готовность", value: "в течение 2 часов" },
          { label: "Хранение", value: "3 дня" },
          { label: "Магазины", value: `точек: ${STORE_COUNT}` },
        ],
        storesLink: "Смотреть магазины",
      },
    ],
    steps: {
      title: "Как это работает",
      items: [
        { title: "Заказ", body: "Вы оформляете заказ на сайте или по телефону." },
        { title: "Подтверждение", body: "Менеджер связывается с вами для подтверждения." },
        { title: "Отправка", body: "Заказ передаётся курьеру или готовится к выдаче." },
        { title: "Получение", body: "Вы получаете заказ в удобное время." },
      ],
    },
    more: { label: "Условия возврата", href: "returns" },
  },
  en: {
    title: "Delivery",
    intro: "A courier brings your order to the door, or you pick it up from a store.",
    cards: [
      {
        title: "Courier delivery",
        body: "Courier delivery to your door at a convenient time. Card payment on delivery is possible.",
        facts: [
          { label: "Across Tashkent", value: "from 30,000 UZS" },
          { label: "Free", value: "from 1,500,000 UZS" },
          { label: "Term (Tashkent)", value: "1–2 days" },
          { label: "Regions", value: "3–5 days" },
        ],
      },
      {
        title: "Pickup",
        body: "Pick up your order from any Neoflam branded store in Tashkent for free.",
        facts: [
          { label: "Cost", value: "Free" },
          { label: "Readiness", value: "within 2 hours" },
          { label: "Storage", value: "3 days" },
          { label: "Stores", value: `${STORE_COUNT} locations` },
        ],
        storesLink: "See stores",
      },
    ],
    steps: {
      title: "How it works",
      items: [
        { title: "Order", body: "You place an order on the website or by phone." },
        { title: "Confirmation", body: "A manager contacts you to confirm." },
        { title: "Shipment", body: "The order is handed to a courier or prepared for pickup." },
        { title: "Receipt", body: "You receive the order at a convenient time." },
      ],
    },
    more: { label: "Return conditions", href: "returns" },
  },
};

export const returns: Record<Locale, ServicePage> = {
  uz: {
    title: "Qaytarish",
    intro: "Mahsulot mos kelmasa, 14 kun ichida qaytarishingiz mumkin.",
    stats: [
      { value: "14 kun", label: "Qaytarish muddati" },
      { value: "10 kungacha", label: "Pulni qaytarish" },
      { value: "Pullik", label: "Qaytarish yetkazuvi (mijoz hisobidan)" },
      { value: "Bepul", label: "Nuqson bo‘lsa" },
    ],
    conditions: {
      title: "Qaytarish shartlari",
      items: [
        "Mahsulot ishlatilmagan va o‘zining tovar ko‘rinishi, iste’mol xususiyatlarini saqlab qolgan.",
        "Original qadoq, etiketkalar va yorliqlar saqlangan.",
        "Buyurtmani olgandan beri 14 kundan ko‘p vaqt o‘tmagan.",
        "Tovar yoki kassa cheki mavjud.",
      ],
    },
    steps: {
      title: "Qaytarishni qanday rasmiylashtirish",
      items: [
        { title: "Biz bilan bog‘laning", body: "{phone} raqamiga qo‘ng‘iroq qiling yoki buyurtma raqamini ko‘rsatib {email} ga yozing." },
        { title: "Mahsulotni tayyorlang", body: "Mahsulotni original qadoqqa joylang, chek va to‘ldirilgan qaytarish arizasini ilova qiling." },
        { title: "Kuryerga topshiring", body: "Agar qaytarish sotuvchi aybi bilan bo‘lsa, kuryerimiz mahsulotni bepul, aks holda sizning hisobingizdan olib ketadi." },
        { title: "Pulni oling", body: "Mahsulotni olganimizdan so‘ng 5–10 ish kuni ichida pul kartangizga qaytariladi." },
      ],
    },
    note: {
      title: "Qaytarilmaydi",
      body: "O‘zbekiston Respublikasi qonunchiligiga muvofiq, buyurtma bo‘yicha tayyorlangan yoki foydalanish izlari bo‘lgan sifatli mahsulotlar.",
    },
    more: { label: "Yetkazib berish", href: "delivery" },
  },
  ru: {
    title: "Возврат",
    intro: "Если товар не подошёл, его можно вернуть в течение 14 дней.",
    stats: [
      { value: "14 дней", label: "Срок возврата" },
      { value: "до 10 дней", label: "Возврат денег" },
      { value: "Платно", label: "Доставка возврата (за счёт клиента)" },
      { value: "Бесплатно", label: "При браке" },
    ],
    conditions: {
      title: "Условия возврата",
      items: [
        "Товар не был в употреблении и сохранил товарный вид и потребительские свойства.",
        "Сохранены оригинальная упаковка, этикетки и ярлыки.",
        "Прошло не более 14 дней с момента получения заказа.",
        "Есть товарный или кассовый чек.",
      ],
    },
    steps: {
      title: "Как оформить возврат",
      items: [
        { title: "Свяжитесь с нами", body: "Позвоните по номеру {phone} или напишите на {email} с указанием номера заказа." },
        { title: "Подготовьте товар", body: "Упакуйте товар в оригинальную упаковку, приложите чек и заполненное заявление на возврат." },
        { title: "Передайте курьеру", body: "Наш курьер заберёт товар бесплатно, если возврат по вине продавца, или за ваш счёт." },
        { title: "Получите деньги", body: "Деньги вернутся на вашу карту в течение 5–10 рабочих дней после получения товара." },
      ],
    },
    note: {
      title: "Не подлежит возврату",
      body: "Товары надлежащего качества, изготовленные на заказ или со следами эксплуатации, согласно законодательству Республики Узбекистан.",
    },
    more: { label: "Доставка", href: "delivery" },
  },
  en: {
    title: "Returns",
    intro: "If a product isn't right for you, you can return it within 14 days.",
    stats: [
      { value: "14 days", label: "Return term" },
      { value: "Up to 10 days", label: "Refund" },
      { value: "Paid", label: "Return delivery (at the customer's expense)" },
      { value: "Free", label: "For defects" },
    ],
    conditions: {
      title: "Return conditions",
      items: [
        "The product has not been used and has kept its presentation and consumer properties.",
        "The original packaging, labels and tags are preserved.",
        "No more than 14 days have passed since you received the order.",
        "You have a sales or cash receipt.",
      ],
    },
    steps: {
      title: "How to arrange a return",
      items: [
        { title: "Contact us", body: "Call {phone} or write to {email}, with your order number." },
        { title: "Prepare the product", body: "Pack the product in its original packaging, and attach the receipt and a completed return form." },
        { title: "Hand it to the courier", body: "Our courier picks up the product for free if the return is the seller's fault, otherwise at your expense." },
        { title: "Get your money", body: "The money is returned to your card within 5–10 business days after we receive the product." },
      ],
    },
    note: {
      title: "Non returnable",
      body: "Goods of proper quality made to order or with signs of use, in accordance with the legislation of the Republic of Uzbekistan.",
    },
    more: { label: "Delivery", href: "delivery" },
  },
};

export const warranty: Record<Locale, ServicePage> = {
  uz: {
    title: "Kafolat",
    intro: "O‘zbekistonda Veltrix Global rasmiy distribyutori orqali sotiladigan barcha Neoflam mahsulotlariga rasmiy kafolat.",
    stats: [
      { value: "12 oy", label: "Barcha Neoflam mahsulotlariga kafolat" },
      { value: "3 ish kuni", label: "Murojaatni ko‘rib chiqish" },
    ],
    conditions: {
      title: "Kafolat shartlari",
      items: [
        "Kafolat Veltrix Global rasmiy distribyutori tomonidan beriladi.",
        "Amal qilish muddati chekda ko‘rsatilgan xarid sanasidan boshlanadi.",
        "Murojaat qilishda xaridni tasdiqlovchi hujjatni taqdim etish kerak.",
      ],
    },
    coverage: {
      covered: {
        title: "Nima qamrab olinadi",
        items: [
          "To‘g‘ri foydalanishda qoplama nuqsonlari",
          "Zavod nuqsoni tufayli, foydalanuvchi aybisiz korpus deformatsiyasi",
          "Furnitura nuqsoni (dastalar, qopqoqlar)",
          "Ishlab chiqarishdagi zavod nuqsonlari",
        ],
      },
      excluded: {
        title: "Qamrab olinmaydi",
        items: [
          "Mexanik shikastlanishlar va tirnalishlar (zarba, tushib ketish)",
          "Metall kurakchalar va buyumlardan shikastlanish",
          "Idish yuvish mashinasida yuvish (agar taqiqlangan bo‘lsa)",
          "Induksiyaga mo‘ljallanmagan modellarni induksiyada ishlatish",
          "Bo‘sh idishni olovda qizdirib yuborish",
        ],
      },
    },
    steps: {
      title: "Kafolat bo‘yicha qanday murojaat qilish mumkin",
      items: [
        { title: "Biz bilan bog‘laning", body: "{phone} raqamiga qo‘ng‘iroq qiling va muammoni tavsiflang." },
        { title: "Fotosurat yuboring", body: "Nuqson fotosuratlarini {email} ga yuboring." },
        { title: "Javobni oling", body: "Murojaatni 3 ish kuni ichida ko‘rib chiqamiz." },
      ],
    },
    more: { label: "Qaytarish shartlari", href: "returns" },
  },
  ru: {
    title: "Гарантия",
    intro: "Официальная гарантия на всю продукцию Neoflam, реализуемую через официального дистрибьютора Veltrix Global в Узбекистане.",
    stats: [
      { value: "12 месяцев", label: "Гарантия на всю продукцию Neoflam" },
      { value: "3 рабочих дня", label: "Рассмотрение обращения" },
    ],
    conditions: {
      title: "Условия гарантии",
      items: [
        "Гарантия предоставляется официальным дистрибьютором Veltrix Global.",
        "Срок действия отсчитывается с даты покупки, указанной в чеке.",
        "При обращении необходимо предъявить документ, подтверждающий покупку.",
      ],
    },
    coverage: {
      covered: {
        title: "Что покрывается",
        items: [
          "Дефекты покрытия при правильной эксплуатации",
          "Деформация корпуса при заводском браке, не по вине пользователя",
          "Брак фурнитуры (ручки, крышки)",
          "Заводские дефекты при производстве",
        ],
      },
      excluded: {
        title: "Не покрывается",
        items: [
          "Механические повреждения и царапины (удары, падения)",
          "Повреждения от металлических лопаток и приборов",
          "Мытьё в посудомоечной машине (если запрещено)",
          "Использование на индукции моделей, не предназначенных для неё",
          "Перегрев пустой посуды на огне",
        ],
      },
    },
    steps: {
      title: "Как обратиться по гарантии",
      items: [
        { title: "Свяжитесь с нами", body: "Позвоните по номеру {phone} и опишите проблему." },
        { title: "Пришлите фото", body: "Отправьте фотографии дефекта на {email}." },
        { title: "Получите ответ", body: "Мы рассмотрим обращение в течение 3 рабочих дней." },
      ],
    },
    more: { label: "Условия возврата", href: "returns" },
  },
  en: {
    title: "Warranty",
    intro: "An official warranty on all Neoflam products sold through the official distributor Veltrix Global in Uzbekistan.",
    stats: [
      { value: "12 months", label: "Warranty on all Neoflam products" },
      { value: "3 business days", label: "To review your claim" },
    ],
    conditions: {
      title: "Warranty terms",
      items: [
        "The warranty is provided by the official distributor Veltrix Global.",
        "The term is counted from the purchase date shown on the receipt.",
        "When you apply, you need a document confirming the purchase.",
      ],
    },
    coverage: {
      covered: {
        title: "What is covered",
        items: [
          "Coating defects under proper use",
          "Body deformation from a factory defect, not caused by the user",
          "Defects in fittings (handles, lids)",
          "Factory defects from manufacturing",
        ],
      },
      excluded: {
        title: "Not covered",
        items: [
          "Mechanical damage and scratches (impacts, drops)",
          "Damage from metal spatulas and utensils",
          "Washing in a dishwasher (if prohibited)",
          "Using models not made for induction on an induction hob",
          "Overheating empty cookware over a flame",
        ],
      },
    },
    steps: {
      title: "How to make a warranty claim",
      items: [
        { title: "Contact us", body: "Call {phone} and describe the problem." },
        { title: "Send photos", body: "Send photos of the defect to {email}." },
        { title: "Get an answer", body: "We review every claim within 3 business days." },
      ],
    },
    more: { label: "Return conditions", href: "returns" },
  },
};
