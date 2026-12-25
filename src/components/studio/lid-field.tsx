"use client";

import { useEffect, useRef, useState } from "react";
import { Trash, UploadSimple } from "@phosphor-icons/react";
import type { ColorKey } from "@/data/catalog";
import type { LidPlacement, StoredLid, ViewerModel } from "@/data/models";
import { ProductModelViewer, type ModelLabels } from "@/components/product/product-model";
import { readLidTerms, type LidTermsInput } from "@/lib/catalog/lid";
import { analyseGlb, fixGlb, longestSide } from "@/lib/studio/glb-fix";
import { DEFAULT_PLACEMENT, LID_CLIP, lidJoiner, type LidFit } from "@/lib/studio/glb-lid";
import { LID_LIMITS, optimizeGlb } from "@/lib/studio/glb-optimize";
import type { LidDraft } from "@/lib/studio/studio-model";
import { Check, Field, inputClass } from "./studio-app";

/** Lids are made lighter before they are saved, so this can be over the 50 MB a saved file may have. */
const MAX_PICK = 100 * 1024 * 1024;
const MAX_SAVED = 50 * 1024 * 1024;

/** `on`: the product has a lid. The draft stays when it is switched off, so switching back brings the lid back. */
export type LidState = { on: boolean; draft: LidDraft | null };
export const NO_LID: LidState = { on: false, draft: null };
export const lidOf = (s: LidState) => (s.on ? s.draft : null);

/** What is still missing about the lid before the form can be saved, or null. */
export function lidProblem(s: LidState): string | null {
  const lid = lidOf(s);
  if (!lid) return null;
  try {
    readLidTerms(lid.terms);
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
}

/** A saved lid's size and price, as the form shows them. */
export const storedTerms = (lid: StoredLid): LidTermsInput => ({
  sizeCm: lid.sizeCm === null ? "" : String(lid.sizeCm),
  price: lid.price === null ? "" : String(lid.price),
  included: lid.sizeCm !== null && lid.price === null,
});

/** The product's model without the uploaded lid, and what its preview needs. */
export type LidBase = { glb: ArrayBuffer; lidAnimation: string | null; colors: ViewerModel["colors"]; paint: string[] };

type Props = {
  value: LidState;
  onChange: (value: LidState) => void;
  /** null while there is no 3D model to put the lid on; `baseNote` then says what to do. */
  base: LidBase | null;
  baseNote: string;
  canSave: boolean;
  viewerLabels: ModelLabels;
  colorNames: Record<ColorKey, string>;
  /** Told while a picked file is being read, so the form isn't saved without it. */
  onReading: (reading: boolean) => void;
};

/** Reads a picked lid: glass and plastic that would show as metal is fixed, and heavy files are slimmed down. */
async function readLid(file: File): Promise<LidDraft> {
  if (file.size > MAX_PICK) throw new Error("The lid file is over 100 MB. Compress it first (for example at gltf.report).");
  const source = await file.arrayBuffer();
  const info = analyseGlb(source);
  const fixed = fixGlb(source, { longestCm: null, notMetal: info.defaultMetal > 0 });
  const { glb } = await optimizeGlb(fixed, LID_LIMITS).catch(() => {
    throw new Error("That lid file couldn't be read. Export it as a plain .glb, without Draco compression.");
  });
  if (glb.byteLength > MAX_SAVED) throw new Error("The lid file is over 50 MB. Compress it first (for example at gltf.report).");
  // Suggest the file's own width when it looks like a real lid's; AI tools often save made-up sizes.
  const width = Math.round(longestSide(info));
  const sizeCm = width >= 8 && width <= 45 ? String(width) : "";
  return { name: file.name, glb, placement: DEFAULT_PLACEMENT, terms: { sizeCm, price: "", included: false } };
}

type Preview = { url: string; fit: LidFit };

/**
 * The lid section of the product forms: says whether the product has a lid, takes its .glb, shows it on the product's
 * 3D model (with the Open lid button customers get) and lets staff correct the automatic fit.
 */
export function LidField({ value, onChange, base, baseNote, canSave, viewerLabels, colorNames, onReading }: Props) {
  const { on, draft } = value;
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const joiner = useRef<{ key: unknown[]; made: ReturnType<typeof lidJoiner> } | null>(null);
  // Only the file matters here: the text fields of the form re-render this often.
  const baseGlb = base?.glb;
  const baseLidAnimation = base?.lidAnimation ?? null;
  const lidGlb = draft?.glb;
  const placement = draft?.placement;

  useEffect(() => {
    if (!on || !lidGlb || !placement || !baseGlb) return;
    let alive = true;
    const id = setTimeout(async () => {
      try {
        const key = [baseGlb, lidGlb, baseLidAnimation, placement.keepOwnLid];
        if (!joiner.current || key.some((k, i) => k !== joiner.current!.key[i])) {
          joiner.current = { key, made: lidJoiner(baseGlb, lidGlb, baseLidAnimation, placement.keepOwnLid) };
        }
        const { join } = await joiner.current.made;
        if (!alive) return;
        const { glb, fit } = await join(placement);
        if (!alive) return;
        setPreview({ url: URL.createObjectURL(new Blob([glb], { type: "model/gltf-binary" })), fit });
        setError(null);
      } catch (e) {
        if (alive) setError(e instanceof Error ? e.message : "The lid couldn't be put on the model.");
      }
    }, 200);
    return () => {
      alive = false;
      clearTimeout(id);
    };
  }, [on, lidGlb, placement, baseGlb, baseLidAnimation]);

  useEffect(() => {
    if (!preview) return;
    // The viewer may still be loading it when the next one replaces it.
    return () => void setTimeout(() => URL.revokeObjectURL(preview.url), 10_000);
  }, [preview]);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setReading(true);
    onReading(true);
    try {
      // Reading a heavy file blocks the page for some seconds: let "Reading…" show first.
      await new Promise((r) => setTimeout(r, 50));
      const next = await readLid(file);
      setPreview(null);
      // A better file of the same lid keeps the size and price already typed in.
      onChange({ on: true, draft: draft ? { ...next, terms: { ...draft.terms, sizeCm: draft.terms.sizeCm || next.terms.sizeCm } } : next });
    } catch (e) {
      setError(e instanceof Error ? e.message : "That file isn't a .glb.");
    } finally {
      setReading(false);
      onReading(false);
    }
  };

  const place = (patch: Partial<LidPlacement>) =>
    draft && onChange({ on, draft: { ...draft, placement: { ...draft.placement, ...patch } } });
  const setTerms = (patch: Partial<LidTermsInput>) =>
    draft && onChange({ on, draft: { ...draft, terms: { ...draft.terms, ...patch } } });

  const fileInput = (
    <input
      type="file"
      accept=".glb,model/gltf-binary"
      disabled={!canSave || reading}
      className="sr-only"
      onChange={(e) => {
        pick(e.target.files?.[0]);
        e.target.value = "";
      }}
    />
  );
  const p = draft?.placement;
  const fit = preview?.fit;

  return (
    <fieldset className="mt-5">
      <legend className="caption-5 text-ink-soft">Lid (only for products that have one)</legend>
      <label className="mt-2 inline-flex cursor-pointer items-center gap-3">
        <input
          type="checkbox"
          checked={on}
          onChange={(e) => onChange({ on: e.target.checked, draft })}
          className="size-4 accent-[#141414]"
        />
        <span className="caption-1 text-ink">This product has a lid</span>
      </label>

      {on && (
        <>
          <p className="caption-5 mt-2 max-w-2xl text-ink-soft">
            Upload the lid as its own .glb. It is put on the product&apos;s 3D model, sized to its rim, and customers open and
            close it with the {viewerLabels.openLid} button on the product page. AR shows it closed. The 3D model itself should
            be without a lid.
          </p>

          {!draft ? (
            <label className="mt-3 flex max-w-md cursor-pointer flex-col items-center gap-2 rounded-lg border border-dashed border-ink/30 px-4 py-8 text-center focus-within:border-ink hover:bg-mist/60">
              <UploadSimple weight="bold" className="size-5 text-ink" />
              <span className="caption-1 text-ink">{reading ? "Reading the lid…" : "Choose lid .glb file"}</span>
              <span className="caption-5 text-ink-soft">Up to 100 MB, made lighter for phones automatically</span>
              {fileInput}
            </label>
          ) : (
            <div className="mt-3 grid gap-5 md:grid-cols-2">
              <div className="relative aspect-square overflow-hidden rounded-lg bg-mist">
                {base && preview ? (
                  <ProductModelViewer
                    model={{ src: preview.url, colors: base.colors, paint: base.paint, lidAnimation: LID_CLIP }}
                    labels={{ ...viewerLabels, alt: "Preview of the product with its lid" }}
                    colorNames={colorNames}
                  />
                ) : (
                  <p className="body-6 absolute inset-0 grid place-items-center p-6 text-center text-ink-soft">
                    {base ? "Putting the lid on…" : baseNote}
                  </p>
                )}
              </div>
              <div className="flex min-w-0 flex-col gap-4">
                <div className="flex items-center gap-2">
                  <span title={draft.name} className="caption-1 min-w-0 truncate text-ink">
                    {draft.name}
                  </span>
                  <span className="caption-5 shrink-0 text-ink-soft">{(draft.glb.byteLength / 1024 / 1024).toFixed(1)} MB</span>
                  <label className="caption-1 ml-auto shrink-0 cursor-pointer rounded-full border border-line px-3 py-1.5 text-ink focus-within:border-ink hover:bg-mist">
                    {reading ? "Reading…" : "Replace lid"}
                    {fileInput}
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setPreview(null);
                      setError(null);
                      onChange(NO_LID);
                    }}
                    aria-label="Remove the lid"
                    className="rounded-full p-2 text-ink-soft hover:bg-mist"
                  >
                    <Trash className="size-4" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <Field label="Lid size, cm">
                    <input
                      type="number"
                      min={1}
                      max={100}
                      step={0.5}
                      inputMode="decimal"
                      value={draft.terms.sizeCm}
                      onChange={(e) => setTerms({ sizeCm: e.target.value })}
                      className={inputClass}
                    />
                  </Field>
                  <Field label="Lid price, UZS">
                    <input
                      type="number"
                      min={0}
                      step={1000}
                      inputMode="numeric"
                      value={draft.terms.included ? "" : draft.terms.price}
                      disabled={draft.terms.included}
                      onChange={(e) => setTerms({ price: e.target.value })}
                      className={`${inputClass} disabled:bg-mist`}
                    />
                  </Field>
                  <div className="col-span-2 flex flex-col items-start gap-2">
                    <Check
                      label="Included in the product's price"
                      checked={draft.terms.included}
                      onChange={(included) => setTerms({ included })}
                    />
                    <p className="caption-5 text-ink-soft">
                      {draft.terms.included
                        ? "Customers see that the product's price includes the lid."
                        : "Customers can add the lid on the product page. It is charged on top of the product's price."}
                    </p>
                  </div>
                </div>

                {fit && (
                  <p className="caption-5 text-ink-soft">
                    Lid width on the product: <span className="text-ink">{fit.shownCm.toFixed(0)} cm</span> (in its file:{" "}
                    {fit.fileCm.toFixed(0)} cm).
                    {Math.abs(fit.shownCm / fit.fileCm - 1) > 0.15 &&
                      " These differ a lot. If the lid's file has the real size, the product's 3D model is saved at a wrong size."}
                  </p>
                )}

                {p && (
                  <div className="flex flex-col gap-2">
                    <p className="caption-1 text-ink">Adjust the fit</p>
                    <Slider label="Size, %" value={p.size} min={80} max={120} step={0.5} onChange={(size) => place({ size })} />
                    <Slider label="Height, mm" value={p.up} min={-30} max={30} step={0.5} onChange={(up) => place({ up })} />
                    <Slider label="Left / right, mm" value={p.side} min={-30} max={30} step={0.5} onChange={(side) => place({ side })} />
                    <Slider label="Back / front, mm" value={p.front} min={-30} max={30} step={0.5} onChange={(front) => place({ front })} />
                    <Slider label="Turn, °" value={p.turn} min={-180} max={180} step={1} onChange={(turn) => place({ turn })} />
                    <div className="mt-1 flex flex-wrap gap-2">
                      <Check label="Turn upside down" checked={p.flip} onChange={(flip) => place({ flip })} />
                      {(!!fit?.ownLid.length || p.keepOwnLid) && (
                        <Check
                          label={`Keep the model's own lid${fit?.ownLid.length ? ` (${fit.ownLid.slice(0, 3).join(", ")})` : ""}`}
                          checked={p.keepOwnLid}
                          onChange={(keepOwnLid) => place({ keepOwnLid })}
                        />
                      )}
                      <button
                        type="button"
                        onClick={() => place(DEFAULT_PLACEMENT)}
                        className="caption-5 rounded-full px-3 py-1.5 text-ink underline underline-offset-4"
                      >
                        Back to automatic
                      </button>
                    </div>
                    {!!fit?.ownLid.length && !p.keepOwnLid && (
                      <p className="caption-5 text-ink-soft">The 3D model already had a lid. The uploaded one replaces it.</p>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
          {!base && !draft && <p className="caption-5 mt-2 text-ink-soft">{baseNote}</p>}
        </>
      )}
      {error && (
        <p role="alert" className="caption-1 mt-2 text-brand">
          {error}
        </p>
      )}
    </fieldset>
  );
}

function Slider({
  label,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (n: number) => void;
}) {
  return (
    <label className="grid grid-cols-[6.5rem_minmax(0,1fr)_2.5rem] items-center gap-3">
      <span className="caption-5 text-ink-soft">{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="min-w-0 accent-[#141414]"
      />
      <span className="caption-5 text-right text-ink tabular-nums">{value}</span>
    </label>
  );
}
