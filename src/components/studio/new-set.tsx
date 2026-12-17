"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ArrowLeft, CheckCircle, ImagesSquare, WarningCircle } from "@phosphor-icons/react";
import { categoryKeys, colorKeys, featureKeys, type CategoryKey, type ColorKey, type FeatureKey } from "@/data/catalog";
import type { Locale } from "@/i18n/config";
import { saveProduct, setProductGift } from "@/app/[lang]/studio/actions";
import type { PickOption } from "@/lib/studio/pick-options";
import { Swatch } from "@/components/catalog/swatch";
import { slugify, type Note } from "./product-form";
import { MAX_PHOTOS, PhotoField } from "./photo-field";
import { GiftField, giftCard } from "./gift-field";
import { formatUzs, ProductPicker } from "./product-picker";
import { Field, inputClass, primaryButton, secondaryButton } from "./studio-app";

type Props = {
  lang: string;
  canSave: boolean;
  options: PickOption[];
  /** Collections (series) already in the catalog, offered while typing. */
  brands: string[];
  colorNames: Record<ColorKey, string>;
  categoryNames: Record<CategoryKey, string>;
  featureNames: Record<FeatureKey, string>;
};

type Taglines = Record<Locale, string>;
type Created = { slug: string; name: string; visible: boolean; gift: { name: string; error: string | null } | null };
const LOCALES: Locale[] = ["uz", "ru", "en"];

/** Values every piece shares (colours, feature tags), in the order of `all`. */
function shared<T>(lists: T[][], all: readonly T[]): T[] {
  if (!lists.length) return [];
  return all.filter((x) => lists.every((l) => l.includes(x)));
}

/** "a, b and c" */
function joinNames(names: string[], and: string) {
  return names.length < 2 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} ${and} ${names.at(-1)}`;
}

/** The set's short description in each language, listing its pieces. */
function autoTaglines(names: string[]): Taglines {
  if (!names.length) return { uz: "", ru: "", en: "" };
  const n = names.length;
  return {
    uz: `${n} talik nabor: ${joinNames(names, "va")}.`,
    ru: `Набор из ${n} предметов: ${joinNames(names, "и")}.`,
    en: `${n}-piece set: ${joinNames(names, "and")}.`,
  };
}

/** The category most pieces are in (ties go to the one listed first: cookware, storage...). */
function mainCategory(pieces: PickOption[]): CategoryKey {
  const count = (c: CategoryKey) => pieces.filter((p) => p.category === c).length;
  return [...categoryKeys].sort((a, b) => count(b) - count(a))[0];
}

/**
 * Make a set out of products already in the shop: pick the pieces, name it and set its price, brand and colour.
 * The set gets its own product page listing the pieces with the saving, each piece's page shows the set, and it
 * joins the "Sets" collection. Category, feature tags and descriptions follow the pieces unless changed here.
 */
export function NewSet({ lang, canSave, options, brands, colorNames, categoryNames, featureNames }: Props) {
  const [round, setRound] = useState(0);
  const [created, setCreated] = useState<Created | null>(null);

  if (created) {
    return (
      <section aria-labelledby="created-title" className="max-w-xl">
        <BackLink lang={lang} />
        <div className="mt-6 rounded-lg bg-mist p-6">
          {created.gift?.error ? (
            <WarningCircle weight="fill" className="size-8 text-brand" />
          ) : (
            <CheckCircle weight="fill" className="size-8 text-[#1f6b3a]" />
          )}
          <h1 id="created-title" className="title-3 mt-3 text-ink">
            Set created
          </h1>
          <p role="status" className="body-6 mt-2 text-ink-soft">
            {created.visible
              ? `${created.name} is in the shop now, in the Sets collection, and each of its pieces shows it on its page.`
              : `${created.name} is saved but hidden from the shop. Turn on “Visible in the shop” in the Studio to show it.`}
          </p>
          {created.gift && (
            <p role={created.gift.error ? "alert" : "status"} className={`body-6 mt-2 ${created.gift.error ? "text-brand" : "text-ink-soft"}`}>
              {created.gift.error
                ? `The set was saved, but its gift wasn't: ${created.gift.error}`
                : `Gift: ${created.gift.name} comes free with every set, and the set's page shows it.`}
            </p>
          )}
          <div className="mt-5 flex flex-wrap gap-2">
            {created.visible && (
              <Link href={`/${lang}/products/${created.slug}`} className={primaryButton}>
                View in the shop
              </Link>
            )}
            <button
              type="button"
              onClick={() => {
                setCreated(null);
                setRound((n) => n + 1);
                window.scrollTo({ top: 0 });
              }}
              className={created.visible ? secondaryButton : primaryButton}
            >
              Create another set
            </button>
            <Link href={`/${lang}/studio`} className={secondaryButton}>
              Back to Studio
            </Link>
          </div>
        </div>
      </section>
    );
  }

  return (
    <div>
      <BackLink lang={lang} />
      <h1 className="heading-4 mt-4 text-ink">New set</h1>
      <p className="body-6 mt-1 max-w-2xl text-ink-soft">
        Put a set together from products already in the shop. Its page lists the pieces and the saving against buying
        them one by one, every piece&apos;s page offers the set, and it joins the Sets collection.
      </p>
      {!canSave && (
        <p role="status" className="caption-1 mt-4 rounded-lg bg-[#fff6e0] px-4 py-3 text-ink">
          Supabase isn&apos;t configured here, so sets can&apos;t be saved.
        </p>
      )}
      <SetForm
        key={round}
        canSave={canSave}
        options={options}
        brands={brands}
        colorNames={colorNames}
        categoryNames={categoryNames}
        featureNames={featureNames}
        onCreated={setCreated}
      />
    </div>
  );
}

function SetForm({
  canSave,
  options,
  brands,
  colorNames,
  categoryNames,
  featureNames,
  onCreated,
}: Omit<Props, "lang"> & { onCreated: (set: Created) => void }) {
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [items, setItems] = useState<string[]>([]);
  const [price, setPrice] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [active, setActive] = useState(true);
  const [gift, setGift] = useState<string | null>(null);
  // null = follow the pieces; set once changed by hand.
  const [brand, setBrand] = useState<string | null>(null);
  const [colors, setColors] = useState<ColorKey[] | null>(null);
  const [features, setFeatures] = useState<FeatureKey[] | null>(null);
  const [category, setCategory] = useState<CategoryKey | null>(null);
  const [tagline, setTagline] = useState<Partial<Taglines>>({});
  const [uploading, setUploading] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<Note | null>(null);
  const router = useRouter();

  const bySlug = useMemo(() => new Map(options.map((o) => [o.slug, o])), [options]);
  const pieces = items.map((s) => bySlug.get(s)).filter((p): p is PickOption => !!p);

  // What the set takes from its pieces until changed here.
  const brandsOfPieces = [...new Set(pieces.map((p) => p.collection))];
  const makers = [...new Set(pieces.map((p) => p.brand))];
  const auto = {
    brand: brandsOfPieces.length === 1 ? (brandsOfPieces[0] ?? "") : "",
    colors: shared(pieces.map((p) => p.colors), colorKeys),
    features: shared(pieces.map((p) => p.features ?? []), featureKeys),
    category: pieces.length ? mainCategory(pieces) : ("cookware" as CategoryKey),
    tagline: autoTaglines(pieces.map((p) => p.name)),
  };
  const value = {
    brand: brand ?? auto.brand,
    colors: colors ?? auto.colors,
    features: features ?? auto.features,
    category: category ?? auto.category,
    tagline: { uz: tagline.uz ?? auto.tagline.uz, ru: tagline.ru ?? auto.tagline.ru, en: tagline.en ?? auto.tagline.en },
  };

  const total = pieces.reduce((sum, p) => sum + (p.price ?? 0), 0);
  const allPriced = pieces.length > 0 && pieces.every((p) => p.price !== null);
  const priceNumber = price.trim() === "" ? null : Number(price);
  const saving = allPriced && priceNumber !== null ? total - priceNumber : null;

  const giftOption = gift ? bySlug.get(gift) : undefined;
  const piecePhotos = pieces.map((p) => p.image).filter((src) => src && !photos.includes(src));

  const create = async () => {
    setMessage(null);
    const problem =
      !name.trim()
        ? "Give the set a name."
        : items.length < 2
          ? "Add at least two products to the set."
          : priceNumber === null || !Number.isFinite(priceNumber) || priceNumber <= 0
            ? "Enter the set's price."
            : !photos.length
              ? "Add at least one photo (or use the pieces' photos)."
              : null;
    if (problem) {
      setMessage({ tone: "error", text: problem });
      return;
    }
    setBusy(true);
    const result = await saveProduct({
      isNew: true,
      slug,
      name,
      category: value.category,
      type: null,
      colors: value.colors,
      features: value.features,
      price: priceNumber,
      tagline: value.tagline,
      photos,
      variants: [],
      setItems: items,
      collection: value.brand.trim() || null,
      // The maker: the one all pieces share (Neoflam for nearly everything).
      brand: makers.length === 1 ? makers[0] : "Neoflam",
      active,
    });
    if (!result.ok) {
      setBusy(false);
      setMessage({ tone: "error", text: result.error });
      return;
    }
    let giftNote: Created["gift"] = null;
    if (giftOption) {
      const added = await setProductGift(result.slug, giftOption.slug);
      giftNote = { name: giftOption.name, error: added.ok ? null : added.error };
    }
    setBusy(false);
    router.refresh();
    onCreated({ slug: result.slug, name: name.trim(), visible: active, gift: giftNote });
  };

  return (
    <section aria-label="New set" className="mt-6 max-w-3xl">
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Set name">
          <input
            value={name}
            maxLength={80}
            placeholder="e.g. FIKA APEX Black set"
            onChange={(e) => {
              setName(e.target.value);
              if (!slugTouched) setSlug(slugify(e.target.value));
            }}
            className={inputClass}
          />
        </Field>
        <Field label="Web address">
          <div className="flex items-center rounded-lg border border-line bg-white pl-3">
            <span className="caption-5 shrink-0 text-ink-soft">/products/</span>
            <input
              value={slug}
              maxLength={80}
              onChange={(e) => {
                setSlugTouched(true);
                setSlug(slugify(e.target.value));
              }}
              className="body-6 w-full min-w-0 rounded-lg bg-transparent py-2 pr-3 text-ink"
            />
          </div>
        </Field>
      </div>

      <ProductPicker
        value={items}
        onChange={setItems}
        options={options}
        exclude={slug}
        legend="Products in the set (search, then click or press Enter to add; the set's page lists them in this order)"
      />

      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        <Field label="Set price (UZS)">
          <input
            type="number"
            min={0}
            step={1000}
            inputMode="numeric"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            className={inputClass}
          />
        </Field>
        <Field label={brand === null && auto.brand ? "Collection (same as the pieces)" : "Collection (series)"}>
          <input
            value={value.brand}
            list="set-brands"
            maxLength={40}
            placeholder="e.g. FIKA Apex"
            onChange={(e) => setBrand(e.target.value)}
            className={inputClass}
          />
          <datalist id="set-brands">
            {brands.map((b) => (
              <option key={b} value={b} />
            ))}
          </datalist>
        </Field>
      </div>
      {items.length > 0 && (
        <p className={`caption-5 mt-2 ${saving !== null && saving <= 0 ? "text-brand" : "text-ink-soft"}`}>
          {!allPriced
            ? "Some pieces have no price, so the set page can't show a saving."
            : saving === null
              ? `The pieces cost ${formatUzs(total)} separately.`
              : saving > 0
                ? `The pieces cost ${formatUzs(total)} separately, so customers save ${formatUzs(saving)} (${Math.round((saving / total) * 100)}%).`
                : `The set costs as much as or more than its pieces separately (${formatUzs(total)}), so the set page shows no saving.`}
        </p>
      )}

      <fieldset className="mt-5">
        <legend className="caption-5 text-ink-soft">
          Colour{colors === null && auto.colors.length ? " (the colour all pieces share)" : ""}
        </legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {colorKeys.map((c) => {
            const on = value.colors.includes(c);
            return (
              <label
                key={c}
                className={`caption-5 inline-flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 ${
                  on ? "border-ink bg-ink text-white" : "border-line bg-white text-ink"
                }`}
              >
                <input
                  type="checkbox"
                  checked={on}
                  onChange={(e) => setColors(e.target.checked ? [...value.colors, c] : value.colors.filter((x) => x !== c))}
                  className="sr-only"
                />
                <Swatch color={c} className="size-3.5" />
                {colorNames[c]}
              </label>
            );
          })}
        </div>
      </fieldset>

      <GiftField
        current={giftOption ? giftCard(giftOption, colorNames) : null}
        value={gift}
        onPick={setGift}
        onRemove={() => setGift(null)}
        options={options.filter((o) => o.active && !o.isSet && o.slug !== slug && !items.includes(o.slug))}
        colorNames={colorNames}
        legend="Gift with the set (optional: given free with every set bought)"
      />

      <PhotoField
        photos={photos}
        setPhotos={setPhotos}
        canSave={canSave}
        onMessage={setMessage}
        onUploadingChange={setUploading}
        legend="Photos of the set (the first one is the main photo in the shop)"
        extra={
          piecePhotos.length > 0 &&
          photos.length < MAX_PHOTOS && (
            <button
              type="button"
              onClick={() => setPhotos((p) => [...p, ...piecePhotos].slice(0, MAX_PHOTOS))}
              className="caption-1 mt-2 inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-ink hover:bg-mist"
            >
              <ImagesSquare className="size-4" /> Use the pieces&apos; photos ({piecePhotos.length})
            </button>
          )
        }
      />

      <details className="group mt-6 rounded-lg border border-line px-4 py-3">
        <summary className="caption-1 cursor-pointer text-ink">
          More details <span className="caption-5 text-ink-soft">(filled in from the pieces; change them if needed)</span>
        </summary>

        <div className="mt-4 grid gap-5 sm:grid-cols-2">
          <Field label="Category">
            <select value={value.category} onChange={(e) => setCategory(e.target.value as CategoryKey)} className={inputClass}>
              {categoryKeys.map((c) => (
                <option key={c} value={c}>
                  {categoryNames[c]}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <fieldset className="mt-5">
          <legend className="caption-5 text-ink-soft">Feature tags (shown under the price; by default the ones every piece has)</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {featureKeys.map((f) => {
              const on = value.features.includes(f);
              return (
                <label
                  key={f}
                  className={`caption-5 inline-flex cursor-pointer items-center rounded-full border px-3 py-1.5 ${
                    on ? "border-ink bg-ink text-white" : "border-line bg-white text-ink"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={on}
                    onChange={(e) =>
                      setFeatures(e.target.checked ? [...value.features, f] : value.features.filter((x) => x !== f))
                    }
                    className="sr-only"
                  />
                  {featureNames[f]}
                </label>
              );
            })}
          </div>
        </fieldset>

        <fieldset className="mt-5 grid gap-3">
          <legend className="caption-5 mb-1 text-ink-soft">Short description (lists the pieces unless you write your own)</legend>
          {LOCALES.map((l) => (
            <label key={l} className="flex items-start gap-2">
              <span className="caption-1 w-8 shrink-0 pt-2 text-ink uppercase">{l}</span>
              <textarea
                value={value.tagline[l]}
                maxLength={300}
                rows={2}
                onChange={(e) => setTagline((t) => ({ ...t, [l]: e.target.value }))}
                className={`${inputClass} resize-y`}
              />
            </label>
          ))}
          {Object.keys(tagline).length > 0 && (
            <button type="button" onClick={() => setTagline({})} className="caption-5 justify-self-start text-ink-soft underline underline-offset-4">
              Go back to the automatic description
            </button>
          )}
        </fieldset>
      </details>

      <label className="mt-5 inline-flex cursor-pointer items-center gap-3">
        <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="size-4 accent-[#141414]" />
        <span className="caption-1 text-ink">Visible in the shop</span>
      </label>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <button type="button" onClick={create} disabled={!canSave || busy || uploading > 0} className={primaryButton}>
          {busy ? "Creating…" : uploading > 0 ? "Uploading photos…" : "Create set"}
        </button>
      </div>
      {message && (
        <p role={message.tone === "error" ? "alert" : "status"} className={`caption-1 mt-3 ${message.tone === "error" ? "text-brand" : "text-[#1f6b3a]"}`}>
          {message.text}
        </p>
      )}
    </section>
  );
}

function BackLink({ lang }: { lang: string }) {
  return (
    <Link href={`/${lang}/studio`} className="body-6 inline-flex items-center gap-2 text-ink-soft hover:text-ink">
      <ArrowLeft weight="bold" className="size-4" /> Studio
    </Link>
  );
}
