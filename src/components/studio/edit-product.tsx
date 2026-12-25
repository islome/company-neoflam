"use client";

import { useEffect, useRef, useState, type ComponentProps } from "react";
import type { StoredModel } from "@/data/models";
import type { ModelLabels } from "@/components/product/product-model";
import { fetchGlb, uploadModel, type LidDraft } from "@/lib/studio/studio-model";
import { LidField, lidOf, lidProblem, storedTerms, type LidBase, type LidState } from "./lid-field";
import { saveLidTerms } from "@/app/[lang]/studio/actions";
import { readLidTerms } from "@/lib/catalog/lid";
import { ProductForm } from "./product-form";

type Props = Omit<ComponentProps<typeof ProductForm>, "children" | "afterSave" | "waiting" | "problem"> & {
  stored: StoredModel | null;
  viewerLabels: ModelLabels;
};

/**
 * The Details form of an existing product, with its lid. The lid is part of the saved 3D model, so when it changed,
 * saving the product also saves the model again with (or without) it.
 */
export function EditProduct({ stored, viewerLabels, ...form }: Props) {
  const [lid, setLid] = useState<LidState>({ on: !!stored?.lid, draft: null });
  const [base, setBase] = useState<LidBase | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  /** The lid that is on the saved model; undefined until its file is loaded. */
  const savedLid = useRef<LidDraft | null | undefined>(stored?.lid ? undefined : null);
  const loading = useRef(false);

  // The files are only needed (and loaded) for products with a lid.
  useEffect(() => {
    if (!lid.on || !stored || base || loading.current) return;
    loading.current = true;
    const s = stored;
    Promise.all([fetchGlb(s.lid?.baseSrc ?? s.src), s.lid ? fetchGlb(s.lid.src) : null])
      .then(([glb, lidGlb]) => {
        if (s.lid && lidGlb) {
          const draft = { name: s.lid.name, glb: lidGlb, placement: s.lid.placement, terms: storedTerms(s.lid) };
          savedLid.current = draft;
          // Unless another file was picked meanwhile.
          setLid((now) => (now.draft ? now : { ...now, draft }));
        }
        const lidAnimation = (s.lid ? s.lid.baseLidAnimation : s.lidAnimation) ?? null;
        setBase({ glb, lidAnimation, colors: s.colors, paint: s.paint });
      })
      .catch((e) => {
        loading.current = false;
        setLoadError(e instanceof Error ? e.message : String(e));
      });
  }, [lid.on, stored, base]);

  const saveLid = async (slug: string, step: (text: string) => void) => {
    const next = lidOf(lid);
    if (savedLid.current === undefined && lid.on && !lid.draft) return; // Still loading or failed to load: nothing was changed.
    if (next === savedLid.current) return;
    const before = savedLid.current;
    if (next && before && next.glb === before.glb && next.placement === before.placement) {
      // Only its size or price changed: the 3D files stay as they are.
      const done = await saveLidTerms(slug, readLidTerms(next.terms));
      if (!done.ok) throw new Error(done.error);
      savedLid.current = next;
      return "The lid's size and price are saved.";
    }
    if (!stored) throw new Error("add the product's 3D model first, on the 3D model tab");
    const model = base ?? {
      glb: await fetchGlb(stored.lid?.baseSrc ?? stored.src),
      lidAnimation: (stored.lid ? stored.lid.baseLidAnimation : stored.lidAnimation) ?? null,
    };
    const { arFiles, arError } = await uploadModel(
      {
        slug,
        glb: model.glb,
        source: stored.source,
        recipe: stored.recipe,
        colors: stored.colors,
        paint: stored.paint,
        lidAnimation: model.lidAnimation,
        lid: next,
        saved: true,
      },
      step,
    );
    savedLid.current = next;
    return `${next ? "The lid is on the 3D model now." : "The lid was taken off the 3D model."}${
      arFiles ? "" : ` The iPhone AR file couldn't be made (${arError ?? "unknown error"}), so iPhones will convert it when AR opens.`
    }`;
  };

  return (
    <ProductForm {...form} afterSave={saveLid} waiting={reading} problem={lidProblem(lid)}>
      <LidField
        value={lid}
        onChange={setLid}
        base={base}
        baseNote={
          !stored
            ? "This product has no 3D model yet. Add it on the 3D model tab first, then come back for the lid."
            : (loadError ?? "Loading the product's 3D model…")
        }
        canSave={!!form.canSave && !!stored}
        viewerLabels={viewerLabels}
        colorNames={form.colorNames}
        onReading={setReading}
      />
    </ProductForm>
  );
}
