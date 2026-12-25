"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Plus, Trash } from "@phosphor-icons/react";
import {
  categoryKeys,
  colorKeys,
  featureKeys,
  typeKeys,
  type CategoryKey,
  type ColorKey,
  type FeatureKey,
  type TypeKey,
} from "@/data/catalog";
import { variantTypes, type Variant, type VariantType } from "@/data/variants";
import type { StudioProduct } from "@/lib/catalog/products";
import { Swatch } from "@/components/catalog/swatch";
import { deleteProduct, saveProduct, setProductGift } from "@/app/[lang]/studio/actions";
import type { PickOption } from "@/lib/studio/pick-options";
import type { StudioGift } from "@/lib/studio/studio-gifts";
import { GiftField, giftCard } from "./gift-field";
import { IconButton, PhotoField } from "./photo-field";
import { ProductPicker } from "./product-picker";

type Props = {
  /** null for a new product. */
  product: StudioProduct | null;
  canSave: boolean;
  categoryNames: Record<CategoryKey, string>;
  colorNames: Record<ColorKey, string>;
  featureNames: Record<FeatureKey, string>;
  variantTypeNames: Record<VariantType, string>;
  /** `note` is set when a follow-up step (afterSave) reports something. */
  onSaved: (slug: string, visible: boolean, note?: Note) => void;
  /** Runs once the product row is saved (e.g. upload its 3D model). Returns a message to show. */
  afterSave?: (slug: string, step: (text: string) => void) => Promise<string | void>;
  /** Something in the extra sections isn't ready to be saved yet. */
  waiting?: boolean;
  /** What is missing in the extra sections. Shown instead of saving. */
  problem?: string | null;
  /** Called with the chosen colours, so a 3D model section can follow them. */
  onColorsChange?: (colors: ColorKey[]) => void;
  /** Extra sections shown above the "Visible in the shop" switch. */
  children?: React.ReactNode;
  /** Called after the product is deleted (existing products only). */
  onDeleted?: (slug: string) => void;
  /** Every product, for the "set contents" picker. Without it the field is hidden. */
  setOptions?: PickOption[];
  /** The product's current gift (from its gift offer), if any. */
  gift?: StudioGift | null;
};

export type Note = { tone: "ok" | "error"; text: string };

/** A size row as typed in the form (numbers stay strings until saving). */
type SizeRow = { type: VariantType; sizeCm: string; volumeL: string; code: string };
const toRow = (v: Variant): SizeRow => ({
  type: v.type,
  sizeCm: String(v.sizeCm),
  volumeL: v.volumeL === null ? "" : String(v.volumeL),
  code: v.code ?? "",
});

/** Cookware types. They decide which home page card ("Pots", "Frying pans", "Deep pans") lists the product. */
const TYPE_LABELS: Record<TypeKey, string> = { pots: "Pots", pans: "Frying pans", deep: "Deep pans" };

const uniqueSorted = (list: (string | null | undefined)[]) =>
  [...new Set(list.filter((x): x is string => !!x))].sort((a, b) => a.localeCompare(b));

/** "Chou Chou ‘Mini’" → "chou-chou-mini" */
export const slugify = (name: string) =>
  name
    .normalize("NFKD")
    .replace(/[̀-ͯ‘’'`ʻʼ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);

export function ProductForm({
  product,
  canSave,
  categoryNames,
  colorNames,
  featureNames,
  variantTypeNames,
  onSaved,
  afterSave,
  waiting = false,
  problem = null,
  onColorsChange,
  children,
  onDeleted,
  setOptions,
  gift = null,
}: Props) {
  const isNew = product === null;
  const [name, setName] = useState(product?.name ?? "");
  const [slug, setSlug] = useState(product?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(false);
  const [category, setCategory] = useState<CategoryKey>(product?.category ?? "cookware");
  const [type, setType] = useState<TypeKey | "">(product?.type ?? "");
  const [colors, setColors] = useState<ColorKey[]>(product?.colors ?? []);
  const [features, setFeatures] = useState<FeatureKey[]>(product?.features ?? []);
  const [price, setPrice] = useState(product?.price != null ? String(product.price) : "");
  const [brand, setBrand] = useState(product?.brand ?? "Neoflam");
  const [collection, setCollection] = useState(product?.collection ?? "");
  const [tagline, setTagline] = useState(product?.tagline ?? { uz: "", ru: "", en: "" });
  // Drop empty photo addresses (some imported products have none), so the first real photo becomes the main one.
  const [photos, setPhotos] = useState<string[]>(
    product ? [product.image, ...(product.gallery ?? [])].filter(Boolean) : [],
  );
  const [sizes, setSizes] = useState<SizeRow[]>((product?.variants ?? []).map(toRow));
  const [active, setActive] = useState(product?.active ?? true);
  const [inStock, setInStock] = useState(product?.inStock ?? true);
  const [mxik, setMxik] = useState(product?.fiscal.mxik ?? "");
  const [packageCode, setPackageCode] = useState(product?.fiscal.packageCode ?? "");
  const [vat, setVat] = useState(product?.fiscal.vatPercent != null ? String(product.fiscal.vatPercent) : "");
  const [setItems, setSetItems] = useState<string[]>(product?.setItems ?? []);
  // The gift is saved with the product, only when changed here.
  const [giftSlug, setGiftSlug] = useState<string | null>(gift?.giftSlug ?? null);
  const [giftEdited, setGiftEdited] = useState(false);
  const [uploading, setUploading] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<Note | null>(null);
  const router = useRouter();

  useEffect(() => onColorsChange?.(colors), [colors, onColorsChange]);

  const save = async () => {
    if (problem) {
      setMessage({ tone: "error", text: problem });
      return;
    }
    setBusy(true);
    setMessage(null);
    const result = await saveProduct({
      isNew,
      slug,
      name,
      category,
      type: type || null,
      colors,
      features,
      price: price.trim() === "" ? null : Number(price),
      tagline,
      photos,
      variants: sizes.map((r) => ({
        type: r.type,
        sizeCm: Number(r.sizeCm),
        volumeL: r.volumeL.trim() === "" ? null : Number(r.volumeL),
        code: r.code.trim() || null,
      })),
      setItems,
      brand,
      collection,
      active,
      inStock,
      fiscal: { mxik: mxik.trim() || null, packageCode: packageCode.trim() || null, vatPercent: vat.trim() === "" ? null : Number(vat) },
    });
    if (!result.ok) {
      setBusy(false);
      setMessage({ tone: "error", text: result.error });
      return;
    }
    let note: Note = {
      tone: "ok",
      text: active ? "Saved. The shop shows the changes now." : "Saved. This product is hidden from the shop.",
    };
    if (giftEdited) {
      const done = await setProductGift(result.slug, giftSlug);
      note = done.ok
        ? { tone: "ok", text: `${note.text} ${giftSlug ? "The gift is set." : "The gift was removed."}` }
        : { tone: "error", text: `The product was saved, but its gift wasn't: ${done.error}` };
    }
    if (afterSave) {
      try {
        const extra = await afterSave(result.slug, (text) => setMessage({ tone: "ok", text }));
        if (extra) note = { tone: "ok", text: `${note.text} ${extra}` };
      } catch (e) {
        note = {
          tone: "error",
          text: isNew
            ? `The product was saved, but its 3D model wasn't: ${e instanceof Error ? e.message : e}. Add the model from the product's 3D tab in the Studio.`
            : `The product was saved, but its lid wasn't: ${e instanceof Error ? e.message : e}. Save again to retry.`,
        };
      }
    }
    setBusy(false);
    setMessage(note);
    onSaved(result.slug, active, note);
    router.refresh();
  };

  const remove = async () => {
    if (!product) return;
    const ok = confirm(
      `Delete ${product.name}? This removes the product from the shop and the Studio, with its photos and 3D model. It can't be undone.`,
    );
    if (!ok) return;
    setBusy(true);
    setMessage(null);
    const result = await deleteProduct(product.slug);
    setBusy(false);
    if (!result.ok) {
      setMessage({ tone: "error", text: result.error });
      return;
    }
    onDeleted?.(product.slug);
    router.refresh();
  };

  return (
    <section aria-labelledby="product-form-title" className="max-w-3xl">
      <h2 id="product-form-title" className="title-3 text-ink">
        {isNew ? "New product" : name || product.name}
      </h2>

      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        <Field label="Name">
          <input
            value={name}
            maxLength={80}
            onChange={(e) => {
              setName(e.target.value);
              if (isNew && !slugTouched) setSlug(slugify(e.target.value));
            }}
            className={inputClass}
          />
        </Field>
        <Field label={isNew ? "Web address" : "Web address (can't change)"}>
          <div className="flex items-center rounded-lg border border-line bg-white pl-3">
            <span className="caption-5 shrink-0 text-ink-soft">/products/</span>
            <input
              value={slug}
              readOnly={!isNew}
              maxLength={80}
              onChange={(e) => {
                setSlugTouched(true);
                setSlug(slugify(e.target.value));
              }}
              className={`body-6 w-full min-w-0 rounded-lg bg-transparent py-2 pr-3 text-ink ${isNew ? "" : "text-ink-soft"}`}
            />
          </div>
        </Field>
        <Field label="Category">
          <select value={category} onChange={(e) => setCategory(e.target.value as CategoryKey)} className={inputClass}>
            {categoryKeys.map((c) => (
              <option key={c} value={c}>
                {categoryNames[c]}
              </option>
            ))}
          </select>
        </Field>
        {category === "cookware" && (
          <Field label="Type (which home page card lists it)">
            <select value={type} onChange={(e) => setType(e.target.value as TypeKey | "")} className={inputClass}>
              <option value="">None</option>
              {typeKeys.map((k) => (
                <option key={k} value={k}>
                  {TYPE_LABELS[k]}
                </option>
              ))}
            </select>
          </Field>
        )}
        <Field label="Brand (the maker)">
          <input value={brand} list="studio-brands" maxLength={40} onChange={(e) => setBrand(e.target.value)} className={inputClass} />
        </Field>
        <Field label="Collection (series, e.g. FIKA; empty for none)">
          <input
            value={collection}
            list="studio-collections"
            maxLength={40}
            onChange={(e) => setCollection(e.target.value)}
            className={inputClass}
          />
        </Field>
        <datalist id="studio-brands">
          {uniqueSorted(["Neoflam", ...(setOptions ?? []).map((o) => o.brand)]).map((b) => (
            <option key={b} value={b} />
          ))}
        </datalist>
        <datalist id="studio-collections">
          {uniqueSorted((setOptions ?? []).map((o) => o.collection)).map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
        <Field label="Price (UZS, empty = “price coming soon”)">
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
      </div>

      <fieldset className="mt-5">
        <legend className="caption-5 text-ink-soft">Colours (leave empty when the product has no colour options)</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {colorKeys.map((c) => {
            const on = colors.includes(c);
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
                  onChange={(e) => setColors((list) => (e.target.checked ? [...list, c] : list.filter((x) => x !== c)))}
                  className="sr-only"
                />
                <Swatch color={c} className="size-3.5" />
                {colorNames[c]}
              </label>
            );
          })}
        </div>
      </fieldset>

      <fieldset className="mt-5">
        <legend className="caption-5 text-ink-soft">Feature tags (shown under the price)</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {featureKeys.map((f) => {
            const on = features.includes(f);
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
                  onChange={(e) => setFeatures((list) => (e.target.checked ? [...list, f] : list.filter((x) => x !== f)))}
                  className="sr-only"
                />
                {featureNames[f]}
              </label>
            );
          })}
        </div>
      </fieldset>

      <fieldset className="mt-5 grid gap-3">
        <legend className="caption-5 mb-1 text-ink-soft">Short tagline</legend>
        {(["uz", "ru", "en"] as const).map((l) => (
          <label key={l} className="flex items-start gap-2">
            <span className="caption-1 w-8 shrink-0 pt-2 text-ink uppercase">{l}</span>
            <textarea
              value={tagline[l]}
              maxLength={300}
              rows={2}
              onChange={(e) => setTagline((t) => ({ ...t, [l]: e.target.value }))}
              className={`${inputClass} resize-y`}
            />
          </label>
        ))}
      </fieldset>

      <PhotoField photos={photos} setPhotos={setPhotos} canSave={canSave} onMessage={setMessage} onUploadingChange={setUploading} />

      <fieldset className="mt-5">
        <legend className="caption-5 text-ink-soft">Sizes in this collection (shown as size buttons on the product page)</legend>
        {sizes.length > 0 && (
          <ul className="mt-2 flex flex-col gap-2">
            {sizes.map((row, i) => {
              const set = (patch: Partial<SizeRow>) => setSizes((list) => list.map((r, j) => (j === i ? { ...r, ...patch } : r)));
              return (
                <li key={i} className="grid grid-cols-2 gap-2 sm:grid-cols-[minmax(0,1.4fr)_repeat(3,minmax(0,1fr))_auto]">
                  <select
                    value={row.type}
                    onChange={(e) => set({ type: e.target.value as VariantType })}
                    aria-label={`Size ${i + 1} type`}
                    className={inputClass}
                  >
                    {variantTypes.map((t) => (
                      <option key={t} value={t}>
                        {variantTypeNames[t]}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={1}
                    step={0.5}
                    inputMode="decimal"
                    placeholder="Size, cm"
                    aria-label={`Size ${i + 1} in cm`}
                    value={row.sizeCm}
                    onChange={(e) => set({ sizeCm: e.target.value })}
                    className={inputClass}
                  />
                  <input
                    type="number"
                    min={0}
                    step={0.1}
                    inputMode="decimal"
                    placeholder="Volume, L"
                    aria-label={`Size ${i + 1} volume in litres (optional)`}
                    value={row.volumeL}
                    onChange={(e) => set({ volumeL: e.target.value })}
                    className={inputClass}
                  />
                  <input
                    placeholder="Code (optional)"
                    maxLength={40}
                    aria-label={`Size ${i + 1} model code (optional)`}
                    value={row.code}
                    onChange={(e) => set({ code: e.target.value })}
                    className={inputClass}
                  />
                  <IconButton label={`Remove size ${i + 1}`} onClick={() => setSizes((list) => list.filter((_, j) => j !== i))}>
                    <Trash className="size-4" />
                  </IconButton>
                </li>
              );
            })}
          </ul>
        )}
        {sizes.length < 30 && (
          <button
            type="button"
            onClick={() =>
              setSizes((list) => [...list, { type: list.at(-1)?.type ?? variantTypes[0], sizeCm: "", volumeL: "", code: "" }])
            }
            className="caption-1 mt-2 inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-ink hover:bg-mist"
          >
            <Plus weight="bold" className="size-3.5" /> Add size
          </button>
        )}
      </fieldset>

      {setOptions && (
        <ProductPicker
          value={setItems}
          onChange={setSetItems}
          options={setOptions}
          exclude={product?.slug ?? slug}
          legend="Set contents (only for sets: each product listed here shows this set on its page)"
        />
      )}

      {setOptions && (
        <ProductGift
          gift={gift}
          giftSlug={giftSlug}
          edited={giftEdited}
          onChange={(slug) => {
            setGiftSlug(slug);
            setGiftEdited(true);
          }}
          options={setOptions.filter((o) => o.active && !o.isSet && o.slug !== (product?.slug ?? slug))}
          allOptions={setOptions}
          colorNames={colorNames}
          isSet={setItems.length > 0}
        />
      )}

      <fieldset className="mt-5">
        <legend className="caption-5 text-ink-soft">Fiscal receipt (needed for online payments; codes from tasnif.soliq.uz)</legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-[minmax(0,2fr)_minmax(0,1.2fr)_7rem]">
          <label className="block">
            <span className="caption-3 text-steel">MXIK (IKPU) code · 17 digits</span>
            <input
              inputMode="numeric"
              value={mxik}
              onChange={(e) => setMxik(e.target.value.replace(/[^\d]/g, "").slice(0, 17))}
              placeholder="e.g. 07323001001000000"
              aria-invalid={mxik !== "" && mxik.length !== 17}
              className={`${inputClass} mt-1 font-mono tabular-nums`}
            />
          </label>
          <label className="block">
            <span className="caption-3 text-steel">Package code</span>
            <input
              inputMode="numeric"
              value={packageCode}
              onChange={(e) => setPackageCode(e.target.value.replace(/[^\d]/g, "").slice(0, 20))}
              className={`${inputClass} mt-1 font-mono tabular-nums`}
            />
          </label>
          <label className="block">
            <span className="caption-3 text-steel">VAT %</span>
            <input
              inputMode="numeric"
              value={vat}
              onChange={(e) => setVat(e.target.value.replace(/[^\d]/g, "").slice(0, 3))}
              placeholder="12"
              className={`${inputClass} mt-1 tabular-nums`}
            />
          </label>
        </div>
        {mxik !== "" && mxik.length !== 17 && <p className="caption-3 mt-1 text-brand">The MXIK code has {mxik.length} of 17 digits.</p>}
      </fieldset>

      {children}

      <div className="mt-5 flex flex-wrap gap-x-8 gap-y-3">
        <label className="inline-flex cursor-pointer items-center gap-3">
          <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="size-4 accent-[#141414]" />
          <span className="caption-1 text-ink">Visible in the shop</span>
        </label>
        <label className="inline-flex cursor-pointer items-center gap-3">
          <input type="checkbox" checked={inStock} onChange={(e) => setInStock(e.target.checked)} className="size-4 accent-[#141414]" />
          <span className="caption-1 text-ink">In stock (untick when sold out: customers then can&apos;t order it)</span>
        </label>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <button type="button" onClick={save} disabled={!canSave || busy || waiting || uploading > 0} className={primaryButton}>
          {busy ? "Saving…" : isNew ? "Create product" : "Save changes"}
        </button>
        {!isNew && canSave && (
          <button
            type="button"
            onClick={remove}
            disabled={busy || uploading > 0}
            className="caption-1 inline-flex items-center gap-2 rounded-full border border-brand/40 px-5 py-2.5 text-brand transition-colors duration-300 hover:bg-brand hover:text-white disabled:cursor-not-allowed disabled:opacity-40 sm:ml-auto"
          >
            <Trash weight="bold" className="size-4" /> Delete product
          </button>
        )}
        {!canSave && <p className="caption-5 text-ink-soft">Connect Supabase to add or edit products.</p>}
      </div>
      {message && (
        <p role={message.tone === "error" ? "alert" : "status"} className={`caption-1 mt-3 ${message.tone === "error" ? "text-brand" : "text-[#1f6b3a]"}`}>
          {message.text}
        </p>
      )}
    </section>
  );
}

const inputClass = "body-6 w-full rounded-lg border border-line bg-white px-3 py-2 text-ink";
const primaryButton =
  "caption-1 inline-flex items-center gap-2 rounded-full bg-ink px-5 py-2.5 text-white transition-opacity duration-300 hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-40";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="caption-5 text-ink-soft">{label}</span>
      {children}
    </label>
  );
}

/** The product's gift: the current one from its offer, or the one picked here (saved with the product). */
function ProductGift({
  gift,
  giftSlug,
  edited,
  onChange,
  options,
  allOptions,
  colorNames,
  isSet,
}: {
  gift: StudioGift | null;
  giftSlug: string | null;
  edited: boolean;
  onChange: (slug: string | null) => void;
  options: PickOption[];
  allOptions: PickOption[];
  colorNames: Record<ColorKey, string>;
  isSet: boolean;
}) {
  const legend = isSet
    ? "Gift with the set (optional: given free with every set bought)"
    : "Gift (optional: given free with every one bought)";
  if (gift && gift.products > 1) {
    return (
      <fieldset className="mt-5">
        <legend className="caption-5 text-ink-soft">{legend}</legend>
        <p className="caption-5 mt-2 max-w-xl rounded-lg bg-mist px-3 py-2 text-ink">
          Gift: {gift.name}. It comes from the offer “{gift.offer}”, shared with {gift.products - 1} other{" "}
          {gift.products === 2 ? "product" : "products"}, so change it in Supabase (neoflam_offers).
        </p>
      </fieldset>
    );
  }
  const option = giftSlug ? allOptions.find((o) => o.slug === giftSlug) : undefined;
  const current = edited
    ? option
      ? giftCard(option, colorNames)
      : null
    : gift
      ? option
        ? giftCard(option, colorNames)
        : { name: gift.name, image: gift.image, detail: "Not a product in the shop" }
      : null;
  const note = edited
    ? "Saved when you save the product."
    : gift && !gift.active
      ? "This gift's offer is switched off in Supabase; picking a gift here switches it on."
      : undefined;
  return (
    <GiftField
      current={current}
      value={giftSlug}
      onPick={onChange}
      onRemove={() => onChange(null)}
      options={options}
      colorNames={colorNames}
      legend={legend}
      note={note}
    />
  );
}
