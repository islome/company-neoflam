/**
 * Personal data processing policy of «VELTRIX GROUP» LLC, Neoflam's distributor in Uzbekistan.
 * Text taken as published on neoflam.uz/{uz,ru,en}/data-policy (December 2026). Keep the three
 * languages in step when the company changes it.
 */
import type { Locale } from "@/i18n/config";
import { LEGAL_EMAIL as POLICY_EMAIL, LEGAL_PHONE as POLICY_PHONE, type LegalDocument } from "./types";

type Policy = LegalDocument;

const uz: Policy = {
  title: "Shaxsiy ma’lumotlarni qayta ishlash siyosati",
  subtitle: "neoflam.uz sayti uchun",
  effective: "Kuchga kirish sanasi: 2026 yil",
  intro:
    "Ushbu Siyosat O‘zbekiston Respublikasining «Shaxsiy ma’lumotlar to‘g‘risida»gi Qonuniga (2019 yil 2 iyul, ЗРУ-547-son) muvofiq ishlab chiqilgan bo‘lib, «VELTRIX GROUP» MCHJ (keyingi o‘rinlarda — «Operator») tomonidan shaxsiy ma’lumotlarni to‘plash, qayta ishlash va himoya qilish tartibini belgilaydi.",
  sections: [
    {
      title: "1. Umumiy qoidalar",
      blocks: [
        { p: "1.1. Ushbu Siyosat https://neoflam.uz sayti (keyingi o‘rinlarda — «Sayt») foydalanuvchilarining (keyingi o‘rinlarda — «Foydalanuvchi» yoki «Subyekt») shaxsiy ma’lumotlarini to‘plash, qayta ishlash, saqlash va himoya qilish tartibini tartibga soladi." },
        { p: "1.2. Saytdan foydalanish, buyurtma berish yoki ro‘yxatdan o‘tish ushbu Siyosat shartlariga to‘liq va shartsiz rozilikni bildiradi." },
        { p: "1.3. Agar Foydalanuvchi ushbu Siyosat shartlariga rozi bo‘lmasa, u Saytdan foydalanishni to‘xtatishi kerak." },
      ],
    },
    {
      title: "2. Operator ma’lumotlari",
      blocks: [
        { p: "2.1. Shaxsiy ma’lumotlar bazasining egasi va operatori:" },
        {
          rows: [
            ["Tashkilot", "«VELTRIX GROUP» MCHJ"],
            ["STIR", "307821603"],
            ["Manzil", "Namangan viloyati, Namangan shahri, Obihayot MFY, Xamrox ko‘chasi, 96-A-uy"],
            ["Telefon", POLICY_PHONE],
            ["Elektron pochta", POLICY_EMAIL],
          ],
        },
        { p: "2.2. Shaxsiy ma’lumotlarni qayta ishlash uchun mas’ul shaxs — Operatorning rahbari yoki u tomonidan tayinlangan vakolatli shaxs." },
      ],
    },
    {
      title: "3. To‘planadigan shaxsiy ma’lumotlar tarkibi",
      blocks: [
        { p: "3.1. Operator quyidagi shaxsiy ma’lumotlarni to‘playdi va qayta ishlaydi:" },
        {
          lead: "Buyurtma berish jarayonida:",
          list: [
            "to‘liq ismi-sharif;",
            "telefon raqami;",
            "elektron pochta manzili;",
            "yetkazib berish manzili;",
            "to‘lov ma’lumotlari (to‘lov tizimi orqali, Operator karta raqamlarini saqlamaydi).",
          ],
        },
        {
          lead: "Saytdan foydalanish jarayonida:",
          list: [
            "IP-manzil;",
            "brauzer turi va versiyasi;",
            "qurilma turi;",
            "saytga tashrif buyurish vaqti va sanasi;",
            "cookie fayllari ma’lumotlari;",
            "sayt bo‘ylab harakat ma’lumotlari.",
          ],
        },
        { p: "3.2. Operator maxsus shaxsiy ma’lumotlarni (irqiy, etnik kelib chiqish, siyosiy qarashlar, diniy e’tiqod, sog‘liq holati va h.k.) to‘plamaydi." },
      ],
    },
    {
      title: "4. Shaxsiy ma’lumotlarni qayta ishlash maqsadlari",
      blocks: [
        { p: "4.1. Shaxsiy ma’lumotlar quyidagi maqsadlarda qayta ishlanadi:" },
        {
          list: [
            "buyurtmalarni rasmiylashtirish va bajarish;",
            "tovarlarni yetkazib berish;",
            "Foydalanuvchi bilan aloqa qilish (buyurtma holati, yangiliklar, aksiyalar);",
            "to‘lovlarni amalga oshirish;",
            "mijozlarga xizmat ko‘rsatish sifatini yaxshilash;",
            "Sayt ishlashini tahlil qilish va yaxshilash;",
            "qonunchilik talablarini bajarish;",
            "marketing va reklama maqsadlari (faqat Foydalanuvchining roziligi bilan).",
          ],
        },
      ],
    },
    {
      title: "5. Shaxsiy ma’lumotlarni qayta ishlashning huquqiy asoslari",
      blocks: [
        { p: "5.1. Shaxsiy ma’lumotlarni qayta ishlash quyidagi asoslarda amalga oshiriladi:" },
        { list: ["Subyektning roziligi;", "shartnomaviy majburiyatlarni bajarish zarurligi;", "Operatorning qonuniy manfaatlari;", "qonunchilik talablari."] },
        { p: `5.2. Foydalanuvchi shaxsiy ma’lumotlarni qayta ishlashga roziligini istalgan vaqtda qaytarib olish huquqiga ega. Buning uchun ${POLICY_EMAIL} manziliga yozma so‘rov yuborishi yetarli.` },
      ],
    },
    {
      title: "6. Shaxsiy ma’lumotlarni uchinchi shaxslarga taqdim etish",
      blocks: [
        { p: "6.1. Operator shaxsiy ma’lumotlarni quyidagi hollarda uchinchi shaxslarga taqdim etishi mumkin:" },
        {
          list: [
            "yetkazib berish xizmatlari — buyurtmani yetkazib berish uchun (ism, manzil, telefon);",
            "to‘lov tizimlari (Payme, Click) — to‘lovni amalga oshirish uchun;",
            "qonun talablariga binoan — davlat organlari so‘rovi bo‘yicha.",
          ],
        },
        { p: "6.2. Operator uchinchi shaxslarga shaxsiy ma’lumotlarni taqdim etishda ularning maxfiyligini ta’minlash uchun tegishli choralarni ko‘radi." },
        { p: "6.3. Operator shaxsiy ma’lumotlarni tijorat maqsadlarida uchinchi shaxslarga sotmaydi." },
      ],
    },
    {
      title: "7. Transchegaraviy ma’lumotlar uzatilishi",
      blocks: [
        { p: "7.1. Operator shaxsiy ma’lumotlarni O‘zbekiston Respublikasi hududidan tashqariga uzatishi mumkin bo‘lgan hollarda (masalan, xalqaro to‘lov tizimlari, analitika xizmatlari), u shaxsiy ma’lumotlar yetarli darajada himoyalanishini ta’minlaydi." },
        { p: "7.2. Transchegaraviy uzatish ЗРУ-547-sonli Qonunning 15-moddasiga muvofiq amalga oshiriladi." },
      ],
    },
    {
      title: "8. Shaxsiy ma’lumotlarni saqlash va himoya qilish",
      blocks: [
        { p: "8.1. Foydalanuvchilarning shaxsiy ma’lumotlar bazasi O‘zbekiston Respublikasi hududida joylashgan serverlarda saqlanadi va qayta ishlanadi." },
        { p: "8.2. Shaxsiy ma’lumotlar faqat ularni to‘plash maqsadlarini bajarish uchun zarur bo‘lgan muddatda saqlanadi." },
        { p: "8.3. Buyurtma ma’lumotlari — kafolat muddati tugaguncha, lekin kamida 3 (uch) yil." },
        { p: "8.4. Marketing maqsadlaridagi ma’lumotlar — Foydalanuvchi roziligini qaytarib olguncha." },
        { p: "8.5. Operator shaxsiy ma’lumotlarni himoya qilish uchun quyidagi choralarni ko‘radi:" },
        {
          list: [
            "texnik choralar: SSL-shifrlash, serverlarni himoya qilish, kirish nazorati;",
            "tashkiliy choralar: xodimlarning maxfiylik majburiyatlari, kirish huquqlarini cheklash;",
            "huquqiy choralar: uchinchi shaxslar bilan maxfiylik kelishuvlari.",
          ],
        },
      ],
    },
    {
      title: "9. Subyektning huquqlari",
      blocks: [
        { p: "9.1. Foydalanuvchi (Subyekt) quyidagi huquqlarga ega:" },
        {
          list: [
            "o‘z shaxsiy ma’lumotlari qayta ishlanishi haqida ma’lumot olish;",
            "shaxsiy ma’lumotlarini o‘zgartirish, to‘ldirish yoki yangilashni talab qilish;",
            "shaxsiy ma’lumotlarini o‘chirishni talab qilish;",
            "shaxsiy ma’lumotlarni qayta ishlashga berilgan rozilikni qaytarib olish;",
            "shaxsiy ma’lumotlarni noqonuniy qayta ishlash holatlarida sudga yoki vakolatli organga murojaat qilish.",
          ],
        },
        { p: `9.2. So‘rovlar ${POLICY_EMAIL} manziliga yozma ravishda yuboriladi va 10 (o‘n) ish kuni ichida ko‘rib chiqiladi.` },
      ],
    },
    {
      title: "10. Siyosatga o‘zgartirishlar kiritish",
      blocks: [
        { p: "10.1. Operator ushbu Siyosatga istalgan vaqtda o‘zgartirishlar kiritish huquqiga ega." },
        { p: "10.2. Siyosatning yangilangan versiyasi Saytda e’lon qilinadi. O‘zgartirishlar e’lon qilingan kundan boshlab kuchga kiradi." },
        { p: "10.3. Foydalanuvchining o‘zgartirishlardan keyin Saytdan foydalanishda davom etishi yangi Siyosat shartlariga roziligini bildiradi." },
      ],
    },
    {
      title: "11. Aloqa ma’lumotlari",
      blocks: [
        { p: "Shaxsiy ma’lumotlarni qayta ishlash bilan bog‘liq barcha savollar va so‘rovlar bo‘yicha murojaat qilish:" },
        {
          rows: [
            ["Tashkilot", "«VELTRIX GROUP» MCHJ"],
            ["Manzil", "Namangan viloyati, Namangan shahri, Obihayot MFY, Xamrox ko‘chasi, 96-A-uy"],
            ["Telefon", POLICY_PHONE],
            ["Elektron pochta", POLICY_EMAIL],
          ],
        },
      ],
    },
  ],
  closing: "Ushbu Siyosat O‘zbekiston Respublikasining «Shaxsiy ma’lumotlar to‘g‘risida»gi Qonuniga (ЗРУ-547) muvofiq ishlab chiqilgan.",
};

const ru: Policy = {
  title: "Политика обработки персональных данных",
  subtitle: "для сайта neoflam.uz",
  effective: "Дата вступления в силу: 2026 г.",
  intro:
    "Настоящая Политика разработана в соответствии с Законом Республики Узбекистан «О персональных данных» (от 2 июля 2019 г., № ЗРУ-547) и определяет порядок сбора, обработки и защиты персональных данных ООО «VELTRIX GROUP» (далее — «Оператор»).",
  sections: [
    {
      title: "1. Общие положения",
      blocks: [
        { p: "1.1. Настоящая Политика регулирует порядок сбора, обработки, хранения и защиты персональных данных пользователей (далее — «Пользователь» или «Субъект») сайта https://neoflam.uz (далее — «Сайт»)." },
        { p: "1.2. Использование Сайта, оформление заказа или регистрация означают полное и безоговорочное согласие с условиями настоящей Политики." },
        { p: "1.3. В случае несогласия с условиями настоящей Политики Пользователь обязан прекратить использование Сайта." },
      ],
    },
    {
      title: "2. Сведения об операторе",
      blocks: [
        { p: "2.1. Собственник и оператор базы персональных данных:" },
        {
          rows: [
            ["Организация", "ООО «VELTRIX GROUP»"],
            ["ИНН", "307821603"],
            ["Адрес", "Наманганская область, г. Наманган, МФЙ Обихайот, ул. Хамрох, д. 96-А"],
            ["Телефон", POLICY_PHONE],
            ["Эл. почта", POLICY_EMAIL],
          ],
        },
        { p: "2.2. Ответственным за обработку персональных данных является руководитель Оператора либо назначенное им уполномоченное лицо." },
      ],
    },
    {
      title: "3. Состав собираемых персональных данных",
      blocks: [
        { p: "3.1. Оператор собирает и обрабатывает следующие персональные данные:" },
        {
          lead: "При оформлении заказа:",
          list: [
            "полное имя (ФИО);",
            "номер телефона;",
            "адрес электронной почты;",
            "адрес доставки;",
            "платёжные данные (через платёжную систему; Оператор не хранит данные банковских карт).",
          ],
        },
        {
          lead: "В ходе использования Сайта:",
          list: ["IP-адрес;", "тип и версия браузера;", "тип устройства;", "время и дата посещения;", "данные файлов cookie;", "данные о навигации по Сайту."],
        },
        { p: "3.2. Оператор не собирает специальные персональные данные (расовая, этническая принадлежность, политические взгляды, религиозные убеждения, состояние здоровья и т. д.)." },
      ],
    },
    {
      title: "4. Цели обработки персональных данных",
      blocks: [
        { p: "4.1. Персональные данные обрабатываются в следующих целях:" },
        {
          list: [
            "оформление и исполнение заказов;",
            "доставка товаров;",
            "связь с Пользователем (статус заказа, новости, акции);",
            "проведение оплаты;",
            "повышение качества обслуживания;",
            "анализ и улучшение работы Сайта;",
            "исполнение требований законодательства;",
            "маркетинговые и рекламные цели (исключительно с согласия Пользователя).",
          ],
        },
      ],
    },
    {
      title: "5. Правовые основания обработки",
      blocks: [
        { p: "5.1. Обработка персональных данных осуществляется на следующих основаниях:" },
        { list: ["согласие Субъекта;", "необходимость исполнения договорных обязательств;", "законные интересы Оператора;", "требования законодательства."] },
        { p: `5.2. Пользователь вправе в любой момент отозвать согласие на обработку персональных данных, направив письменный запрос на адрес ${POLICY_EMAIL}.` },
      ],
    },
    {
      title: "6. Предоставление персональных данных третьим лицам",
      blocks: [
        { p: "6.1. Оператор может предоставлять персональные данные третьим лицам в следующих случаях:" },
        {
          list: [
            "службы доставки — для исполнения заказа (имя, адрес, телефон);",
            "платёжные системы (Payme, Click) — для проведения оплаты;",
            "по требованиям законодательства — по запросам государственных органов.",
          ],
        },
        { p: "6.2. При предоставлении персональных данных третьим лицам Оператор принимает надлежащие меры по обеспечению их конфиденциальности." },
        { p: "6.3. Оператор не продаёт персональные данные третьим лицам в коммерческих целях." },
      ],
    },
    {
      title: "7. Трансграничная передача персональных данных",
      blocks: [
        { p: "7.1. В случаях, когда персональные данные могут передаваться за пределы Республики Узбекистан (например, международные платёжные системы, сервисы аналитики), Оператор обеспечивает надлежащий уровень защиты персональных данных." },
        { p: "7.2. Трансграничная передача осуществляется в соответствии со статьёй 15 Закона № ЗРУ-547." },
      ],
    },
    {
      title: "8. Хранение и защита персональных данных",
      blocks: [
        { p: "8.1. База персональных данных пользователей хранится и обрабатывается на серверах, расположенных на территории Республики Узбекистан." },
        { p: "8.2. Персональные данные хранятся в течение срока, необходимого для достижения целей их сбора." },
        { p: "8.3. Данные о заказах — до окончания гарантийного срока, но не менее 3 (трёх) лет." },
        { p: "8.4. Данные для маркетинговых целей — до момента отзыва согласия Пользователем." },
        { p: "8.5. Оператор обеспечивает защиту персональных данных следующими мерами:" },
        {
          list: [
            "технические меры: SSL-шифрование, защита серверов, контроль доступа;",
            "организационные меры: обязательства сотрудников о конфиденциальности, ограничение прав доступа;",
            "правовые меры: соглашения о конфиденциальности с третьими лицами.",
          ],
        },
      ],
    },
    {
      title: "9. Права субъекта персональных данных",
      blocks: [
        { p: "9.1. Пользователь (Субъект) имеет право:" },
        {
          list: [
            "получать информацию об обработке своих персональных данных;",
            "требовать изменения, дополнения или обновления своих персональных данных;",
            "требовать удаления персональных данных;",
            "отозвать согласие на обработку персональных данных;",
            "обращаться в суд или уполномоченный орган в случае незаконной обработки персональных данных.",
          ],
        },
        { p: `9.2. Запросы направляются в письменной форме на адрес ${POLICY_EMAIL} и рассматриваются в течение 10 (десяти) рабочих дней.` },
      ],
    },
    {
      title: "10. Внесение изменений в Политику",
      blocks: [
        { p: "10.1. Оператор вправе вносить изменения в настоящую Политику в любое время." },
        { p: "10.2. Актуальная версия Политики публикуется на Сайте. Изменения вступают в силу с момента публикации." },
        { p: "10.3. Продолжение использования Сайта после внесения изменений означает согласие Пользователя с обновлённой Политикой." },
      ],
    },
    {
      title: "11. Контактная информация",
      blocks: [
        { p: "По всем вопросам и запросам, связанным с обработкой персональных данных, обращайтесь:" },
        {
          rows: [
            ["Организация", "ООО «VELTRIX GROUP»"],
            ["Адрес", "Наманганская область, г. Наманган, МФЙ Обихайот, ул. Хамрох, д. 96-А"],
            ["Телефон", POLICY_PHONE],
            ["Эл. почта", POLICY_EMAIL],
          ],
        },
      ],
    },
  ],
  closing: "Настоящая Политика разработана в соответствии с Законом Республики Узбекистан «О персональных данных» (№ ЗРУ-547).",
};

const en: Policy = {
  title: "Personal data processing policy",
  subtitle: "for the site neoflam.uz",
  effective: "Effective date: 2026",
  intro:
    "This Policy has been developed in accordance with the Law of the Republic of Uzbekistan \"On Personal Data\" (dated July 2, 2019, No. ЗРУ-547) and defines the procedure for the collection, processing and protection of personal data by «VELTRIX GROUP» LLC (hereinafter — the \"Operator\").",
  sections: [
    {
      title: "1. General provisions",
      blocks: [
        { p: "1.1. This Policy governs the procedure for the collection, processing, storage and protection of personal data of users (hereinafter — the \"User\" or the \"Subject\") of the site https://neoflam.uz (hereinafter — the \"Site\")." },
        { p: "1.2. Use of the Site, placement of an order or registration signifies full and unconditional consent to the terms of this Policy." },
        { p: "1.3. In the event of disagreement with the terms of this Policy, the User is obliged to cease use of the Site." },
      ],
    },
    {
      title: "2. Information about the Operator",
      blocks: [
        { p: "2.1. Owner and operator of the personal data database:" },
        {
          rows: [
            ["Organization", "«VELTRIX GROUP» LLC"],
            ["STIR", "307821603"],
            ["Address", "Namangan region, Namangan city, Obihayot MFY, Khamrokh street, 96-A"],
            ["Telephone", POLICY_PHONE],
            ["Email", POLICY_EMAIL],
          ],
        },
        { p: "2.2. The person responsible for the processing of personal data is the head of the Operator or an authorized person appointed by them." },
      ],
    },
    {
      title: "3. Composition of the personal data collected",
      blocks: [
        { p: "3.1. The Operator collects and processes the following personal data:" },
        {
          lead: "When placing an order:",
          list: [
            "full name;",
            "telephone number;",
            "email address;",
            "delivery address;",
            "payment data (through the payment system; the Operator does not store bank card data).",
          ],
        },
        {
          lead: "In the course of using the Site:",
          list: ["IP address;", "browser type and version;", "device type;", "time and date of visit;", "cookie file data;", "data on navigation through the Site."],
        },
        { p: "3.2. The Operator does not collect special categories of personal data (racial, ethnic origin, political views, religious beliefs, state of health, etc.)." },
      ],
    },
    {
      title: "4. Purposes of processing personal data",
      blocks: [
        { p: "4.1. Personal data is processed for the following purposes:" },
        {
          list: [
            "placement and fulfillment of orders;",
            "delivery of goods;",
            "communication with the User (order status, news, promotions);",
            "carrying out payment;",
            "improving the quality of service;",
            "analysis and improvement of the operation of the Site;",
            "fulfillment of legal requirements;",
            "marketing and advertising purposes (solely with the User's consent).",
          ],
        },
      ],
    },
    {
      title: "5. Legal grounds for processing",
      blocks: [
        { p: "5.1. The processing of personal data is carried out on the following grounds:" },
        { list: ["consent of the Subject;", "necessity for the performance of contractual obligations;", "legitimate interests of the Operator;", "requirements of legislation."] },
        { p: `5.2. The User has the right at any time to withdraw consent to the processing of personal data by sending a written request to ${POLICY_EMAIL}.` },
      ],
    },
    {
      title: "6. Provision of personal data to third parties",
      blocks: [
        { p: "6.1. The Operator may provide personal data to third parties in the following cases:" },
        {
          list: [
            "delivery services — for the fulfillment of the order (name, address, telephone);",
            "payment systems (Payme, Click) — for carrying out payment;",
            "as required by legislation — upon requests from state authorities.",
          ],
        },
        { p: "6.2. When providing personal data to third parties, the Operator takes appropriate measures to ensure their confidentiality." },
        { p: "6.3. The Operator does not sell personal data to third parties for commercial purposes." },
      ],
    },
    {
      title: "7. Cross-border transfer of personal data",
      blocks: [
        { p: "7.1. In cases where personal data may be transferred outside the Republic of Uzbekistan (for example, international payment systems, analytics services), the Operator ensures an appropriate level of protection of personal data." },
        { p: "7.2. Cross-border transfer is carried out in accordance with Article 15 of Law No. ЗРУ-547." },
      ],
    },
    {
      title: "8. Storage and protection of personal data",
      blocks: [
        { p: "8.1. The database of users' personal data is stored and processed on servers located on the territory of the Republic of Uzbekistan." },
        { p: "8.2. Personal data is stored for the period necessary to achieve the purposes of its collection." },
        { p: "8.3. Order data — until the expiration of the warranty period, but not less than 3 (three) years." },
        { p: "8.4. Data for marketing purposes — until the moment the User withdraws consent." },
        { p: "8.5. The Operator ensures the protection of personal data through the following measures:" },
        {
          list: [
            "technical measures: SSL encryption, server protection, access control;",
            "organizational measures: employee confidentiality obligations, restriction of access rights;",
            "legal measures: confidentiality agreements with third parties.",
          ],
        },
      ],
    },
    {
      title: "9. Rights of the personal data subject",
      blocks: [
        { p: "9.1. The User (Subject) has the right to:" },
        {
          list: [
            "receive information about the processing of their personal data;",
            "demand the modification, supplementation or updating of their personal data;",
            "demand the deletion of personal data;",
            "withdraw consent to the processing of personal data;",
            "apply to a court or authorized body in the event of unlawful processing of personal data.",
          ],
        },
        { p: `9.2. Requests are submitted in writing to ${POLICY_EMAIL} and are considered within 10 (ten) business days.` },
      ],
    },
    {
      title: "10. Amendments to the Policy",
      blocks: [
        { p: "10.1. The Operator has the right to amend this Policy at any time." },
        { p: "10.2. The current version of the Policy is published on the Site. Amendments take effect from the moment of publication." },
        { p: "10.3. Continued use of the Site after amendments have been made signifies the User's consent to the updated Policy." },
      ],
    },
    {
      title: "11. Contact information",
      blocks: [
        { p: "For all questions and requests related to the processing of personal data, please contact:" },
        {
          rows: [
            ["Organization", "«VELTRIX GROUP» LLC"],
            ["Address", "Namangan region, Namangan city, Obihayot MFY, Khamrokh street, 96-A"],
            ["Telephone", POLICY_PHONE],
            ["Email", POLICY_EMAIL],
          ],
        },
      ],
    },
  ],
  closing: "This Policy has been developed in accordance with the Law of the Republic of Uzbekistan \"On Personal Data\" (No. ЗРУ-547).",
};

export const dataPolicy: Record<Locale, Policy> = { uz, ru, en };
