import type { Locale } from "@/i18n/config";
import type { RegionId } from "@/lib/checkout-draft";

/**
 * Districts (tumanlar) and cities of each region, for the checkout address form.
 * `uz` is the canonical name and is what gets saved with the order; `ru` is shown on Russian pages.
 * `city: true` marks a city with its own administration (shown as "… shahri" / "г. …").
 *
 * Check this list against the official administrative division before launch; if a customer's
 * district is missing they can still type it in with the "Other" option.
 */
export type District = { uz: string; ru: string; city?: true };

const c = (uz: string, ru: string): District => ({ uz, ru, city: true });
const d = (uz: string, ru: string): District => ({ uz, ru });

export const districts: Record<RegionId, District[]> = {
  "tashkent-city": [
    d("Bektemir", "Бектемир"),
    d("Chilonzor", "Чиланзар"),
    d("Mirobod", "Мирабад"),
    d("Mirzo Ulug‘bek", "Мирзо-Улугбек"),
    d("Olmazor", "Алмазар"),
    d("Sergeli", "Сергели"),
    d("Shayxontohur", "Шайхантахур"),
    d("Uchtepa", "Учтепа"),
    d("Yakkasaroy", "Яккасарай"),
    d("Yangihayot", "Янгихаёт"),
    d("Yashnobod", "Яшнабад"),
    d("Yunusobod", "Юнусабад"),
  ],
  tashkent: [
    c("Nurafshon", "Нурафшан"),
    c("Olmaliq", "Алмалык"),
    c("Angren", "Ангрен"),
    c("Bekobod", "Бекабад"),
    c("Chirchiq", "Чирчик"),
    c("Ohangaron", "Ахангаран"),
    c("Yangiyo‘l", "Янгиюль"),
    d("Bekobod", "Бекабад"),
    d("Bo‘ka", "Бука"),
    d("Bo‘stonliq", "Бостанлык"),
    d("Chinoz", "Чиназ"),
    d("Qibray", "Кибрай"),
    d("Ohangaron", "Ахангаран"),
    d("Oqqo‘rg‘on", "Аккурган"),
    d("Parkent", "Паркент"),
    d("Piskent", "Пскент"),
    d("Quyi Chirchiq", "Куйичирчик"),
    d("O‘rta Chirchiq", "Уртачирчик"),
    d("Yuqori Chirchiq", "Юкоричирчик"),
    d("Toshkent", "Ташкент"),
    d("Yangiyo‘l", "Янгиюль"),
    d("Zangiota", "Зангиата"),
  ],
  andijan: [
    c("Andijon", "Андижан"),
    c("Xonobod", "Ханабад"),
    d("Andijon", "Андижан"),
    d("Asaka", "Асака"),
    d("Baliqchi", "Балыкчи"),
    d("Bo‘ston", "Бустон"),
    d("Buloqboshi", "Булакбаши"),
    d("Izboskan", "Избаскан"),
    d("Jalaquduq", "Джалакудук"),
    d("Xo‘jaobod", "Ходжаабад"),
    d("Qo‘rg‘ontepa", "Кургантепа"),
    d("Marhamat", "Мархамат"),
    d("Oltinko‘l", "Алтынкуль"),
    d("Paxtaobod", "Пахтаабад"),
    d("Shahrixon", "Шахрихан"),
    d("Ulug‘nor", "Улугнор"),
  ],
  bukhara: [
    c("Buxoro", "Бухара"),
    c("Kogon", "Каган"),
    d("Buxoro", "Бухара"),
    d("G‘ijduvon", "Гиждуван"),
    d("Jondor", "Жондор"),
    d("Kogon", "Каган"),
    d("Olot", "Алат"),
    d("Peshku", "Пешку"),
    d("Qorako‘l", "Каракуль"),
    d("Qorovulbozor", "Караулбазар"),
    d("Romitan", "Ромитан"),
    d("Shofirkon", "Шафиркан"),
    d("Vobkent", "Вабкент"),
  ],
  fergana: [
    c("Farg‘ona", "Фергана"),
    c("Marg‘ilon", "Маргилан"),
    c("Qo‘qon", "Коканд"),
    c("Quvasoy", "Кувасай"),
    d("Beshariq", "Бешарык"),
    d("Bog‘dod", "Багдад"),
    d("Buvayda", "Бувайда"),
    d("Dang‘ara", "Дангара"),
    d("Farg‘ona", "Фергана"),
    d("Furqat", "Фуркат"),
    d("Qo‘shtepa", "Куштепа"),
    d("Oltiariq", "Алтыарык"),
    d("Quva", "Кува"),
    d("Rishton", "Риштан"),
    d("So‘x", "Сох"),
    d("Toshloq", "Ташлак"),
    d("Uchko‘prik", "Учкуприк"),
    d("O‘zbekiston", "Узбекистан"),
    d("Yozyovon", "Язъяван"),
  ],
  jizzakh: [
    c("Jizzax", "Джизак"),
    d("Arnasoy", "Арнасай"),
    d("Baxmal", "Бахмал"),
    d("Do‘stlik", "Дустлик"),
    d("Forish", "Фариш"),
    d("G‘allaorol", "Галляарал"),
    d("Sharof Rashidov", "Шараф Рашидов"),
    d("Mirzacho‘l", "Мирзачуль"),
    d("Paxtakor", "Пахтакор"),
    d("Yangiobod", "Янгиабад"),
    d("Zafarobod", "Зафарабад"),
    d("Zarbdor", "Зарбдар"),
    d("Zomin", "Заамин"),
  ],
  kashkadarya: [
    c("Qarshi", "Карши"),
    c("Shahrisabz", "Шахрисабз"),
    d("Chiroqchi", "Чиракчи"),
    d("Dehqonobod", "Дехканабад"),
    d("G‘uzor", "Гузар"),
    d("Qamashi", "Камаши"),
    d("Qarshi", "Карши"),
    d("Koson", "Касан"),
    d("Kasbi", "Касби"),
    d("Kitob", "Китаб"),
    d("Ko‘kdala", "Кукдала"),
    d("Mirishkor", "Миришкор"),
    d("Muborak", "Мубарек"),
    d("Nishon", "Нишан"),
    d("Shahrisabz", "Шахрисабз"),
    d("Yakkabog‘", "Яккабаг"),
  ],
  khorezm: [
    c("Urganch", "Ургенч"),
    c("Xiva", "Хива"),
    d("Bog‘ot", "Багат"),
    d("Gurlan", "Гурлен"),
    d("Xonqa", "Ханка"),
    d("Hazorasp", "Хазарасп"),
    d("Xiva", "Хива"),
    d("Qo‘shko‘pir", "Кошкупыр"),
    d("Shovot", "Шават"),
    d("Tuproqqal’a", "Тупроккала"),
    d("Urganch", "Ургенч"),
    d("Yangiariq", "Янгиарык"),
    d("Yangibozor", "Янгибазар"),
  ],
  namangan: [
    c("Namangan", "Наманган"),
    d("Chortoq", "Чартак"),
    d("Chust", "Чуст"),
    d("Kosonsoy", "Касансай"),
    d("Mingbuloq", "Мингбулак"),
    d("Namangan", "Наманган"),
    d("Norin", "Нарын"),
    d("Pop", "Пап"),
    d("To‘raqo‘rg‘on", "Туракурган"),
    d("Uchqo‘rg‘on", "Учкурган"),
    d("Uychi", "Уйчи"),
    d("Yangiqo‘rg‘on", "Янгикурган"),
  ],
  navoi: [
    c("Navoiy", "Навои"),
    c("Zarafshon", "Зарафшан"),
    c("G‘ozg‘on", "Газган"),
    d("Karmana", "Кармана"),
    d("Konimex", "Канимех"),
    d("Navbahor", "Навбахор"),
    d("Nurota", "Нурата"),
    d("Qiziltepa", "Кызылтепа"),
    d("Tomdi", "Тамды"),
    d("Uchquduq", "Учкудук"),
    d("Xatirchi", "Хатырчи"),
  ],
  samarkand: [
    c("Samarqand", "Самарканд"),
    c("Kattaqo‘rg‘on", "Каттакурган"),
    d("Bulung‘ur", "Булунгур"),
    d("Ishtixon", "Иштыхан"),
    d("Jomboy", "Джамбай"),
    d("Kattaqo‘rg‘on", "Каттакурган"),
    d("Qo‘shrabot", "Кошрабад"),
    d("Narpay", "Нарпай"),
    d("Nurobod", "Нурабад"),
    d("Oqdaryo", "Акдарья"),
    d("Paxtachi", "Пахтачи"),
    d("Pastdarg‘om", "Пастдаргом"),
    d("Payariq", "Пайарык"),
    d("Samarqand", "Самарканд"),
    d("Toyloq", "Тайлак"),
    d("Urgut", "Ургут"),
  ],
  surkhandarya: [
    c("Termiz", "Термез"),
    d("Angor", "Ангор"),
    d("Bandixon", "Бандихан"),
    d("Boysun", "Байсун"),
    d("Denov", "Денау"),
    d("Jarqo‘rg‘on", "Джаркурган"),
    d("Qiziriq", "Кизирик"),
    d("Qumqo‘rg‘on", "Кумкурган"),
    d("Muzrabot", "Музрабад"),
    d("Oltinsoy", "Алтынсай"),
    d("Sariosiyo", "Сариасия"),
    d("Sherobod", "Шерабад"),
    d("Sho‘rchi", "Шурчи"),
    d("Termiz", "Термез"),
    d("Uzun", "Узун"),
  ],
  syrdarya: [
    c("Guliston", "Гулистан"),
    c("Shirin", "Ширин"),
    c("Yangiyer", "Янгиер"),
    d("Boyovut", "Баяут"),
    d("Guliston", "Гулистан"),
    d("Mirzaobod", "Мирзаабад"),
    d("Oqoltin", "Акалтын"),
    d("Sardoba", "Сардоба"),
    d("Sayxunobod", "Сайхунабад"),
    d("Sirdaryo", "Сырдарья"),
    d("Xovos", "Хаваст"),
  ],
  karakalpakstan: [
    c("Nukus", "Нукус"),
    d("Amudaryo", "Амударья"),
    d("Beruniy", "Беруни"),
    d("Bo‘zatov", "Бозатау"),
    d("Chimboy", "Чимбай"),
    d("Ellikqal’a", "Элликкала"),
    d("Kegeyli", "Кегейли"),
    d("Mo‘ynoq", "Муйнак"),
    d("Nukus", "Нукус"),
    d("Qanliko‘l", "Канлыкуль"),
    d("Qo‘ng‘irot", "Кунград"),
    d("Qorao‘zak", "Караузяк"),
    d("Shumanay", "Шуманай"),
    d("Taxiatosh", "Тахиаташ"),
    d("Taxtako‘pir", "Тахтакупыр"),
    d("To‘rtko‘l", "Турткуль"),
    d("Xo‘jayli", "Ходжейли"),
  ],
};

/**
 * The value saved in the draft and the order: the Uzbek name, with " shahri" for cities so a city and the
 * district of the same name (e.g. Samarqand) stay distinct.
 */
export const districtValue = (x: District) => (x.city ? `${x.uz} shahri` : `${x.uz} tumani`);

/** Label in the page's language: "Yunusobod tumani", "Юнусабад р-н" / "г. Самарканд", "Yunusobod district". */
export function districtLabel(x: District, lang: Locale) {
  if (lang === "ru") return x.city ? `г. ${x.ru}` : `${x.ru} р-н`;
  if (lang === "en") return x.city ? `${x.uz} city` : `${x.uz} district`;
  return districtValue(x);
}

/** Districts of a region in the page's language: cities first, then districts, each alphabetical. */
export function districtOptions(region: RegionId, lang: Locale) {
  const collator = new Intl.Collator(lang === "ru" ? "ru" : "uz");
  const name = (x: District) => (lang === "ru" ? x.ru : x.uz);
  return [...districts[region]]
    .sort((a, b) => Number(!!b.city) - Number(!!a.city) || collator.compare(name(a), name(b)))
    .map((x) => ({ value: districtValue(x), label: districtLabel(x, lang) }));
}

/** Label for a saved value, or the value itself when the customer typed it in. */
export function districtText(region: RegionId | "", value: string, lang: Locale) {
  const hit = region ? districts[region].find((x) => districtValue(x) === value) : undefined;
  return hit ? districtLabel(hit, lang) : value;
}
