"use client";

import { useEffect, useRef, useState } from "react";
import { analyseGlb, fixGlb, longestSide, PLAUSIBLE_CM, type GlbAnalysis, type GlbFixes } from "@/lib/studio/glb-fix";

/** An uploaded .glb with the Studio's fixes applied: `glb` is what gets previewed and saved. */
export type FixedGlb = {
  source: ArrayBuffer;
  analysis: GlbAnalysis;
  fixes: GlbFixes;
  glb: ArrayBuffer;
  /** Object URL of `glb` for the preview. The owner revokes it when it replaces or drops this value. */
  url: string;
};

/** Reads a picked .glb. Materials that would render as metal by default are made non-metallic from the start. */
export function fixedGlb(source: ArrayBuffer, fixes?: GlbFixes): FixedGlb {
  const analysis = analyseGlb(source);
  const f = fixes ?? { longestCm: null, notMetal: analysis.defaultMetal > 0 };
  const glb = fixGlb(source, f);
  return { source, analysis, fixes: f, glb, url: URL.createObjectURL(new Blob([glb], { type: "model/gltf-binary" })) };
}

const cm = (n: number) => (n >= 10 ? n.toFixed(0) : n.toFixed(1));

/**
 * Size and material fixes for an uploaded .glb. Shows the size saved in the file, warns when it can't be a real
 * product, takes the real longest side, and offers the "not metal" fix when the file leaves it to the default.
 */
export function GlbFixFields({ value, onChange }: { value: FixedGlb; onChange: (fixes: GlbFixes) => void }) {
  const { analysis, fixes } = value;
  const [text, setText] = useState(fixes.longestCm ? String(fixes.longestCm) : "");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const fileLongest = longestSide(analysis);
  const shownSize = fixes.longestCm
    ? analysis.sizeCm.map((v) => (v * fixes.longestCm!) / fileLongest)
    : analysis.sizeCm;
  const offScale = !fixes.longestCm && (fileLongest < PLAUSIBLE_CM.min || fileLongest > PLAUSIBLE_CM.max);

  const typed = (next: string) => {
    setText(next);
    clearTimeout(timer.current);
    // Rebuilding and reloading the preview on every keystroke is heavy: wait for a pause in typing.
    timer.current = setTimeout(() => {
      const n = Number(next.replace(",", "."));
      onChange({ ...fixes, longestCm: next.trim() && n >= 1 && n <= 300 ? n : null });
    }, 500);
  };

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="caption-1 text-ink">Real size</legend>
      <p className="caption-5 text-ink-soft">
        Size {fixes.longestCm ? "after the fix" : "in the file"}:{" "}
        <span className="text-ink">{shownSize.map(cm).join(" × ")} cm</span>
      </p>
      {offScale && (
        <p role="alert" className="caption-5 rounded-lg bg-[#fbeaea] px-3 py-2 text-brand">
          That can&apos;t be the real size, so AR would show it wrongly. AI tools save models at a made-up size: enter the
          product&apos;s real longest side below.
        </p>
      )}
      <label className="flex flex-col gap-1">
        <span className="caption-5 text-ink-soft">Longest side, cm (for a pan, from the rim to the handle end)</span>
        <input
          type="number"
          inputMode="decimal"
          min={1}
          max={300}
          step={0.1}
          value={text}
          placeholder={`${cm(fileLongest)} (as in the file)`}
          onChange={(e) => typed(e.target.value)}
          className="body-6 w-40 rounded-lg border border-line bg-white px-3 py-2 text-ink"
        />
      </label>
      {analysis.defaultMetal > 0 && (
        <label className="flex items-start gap-2">
          <input
            type="checkbox"
            checked={fixes.notMetal}
            onChange={(e) => onChange({ ...fixes, notMetal: e.target.checked })}
            className="mt-0.5 size-4 accent-ink"
          />
          <span className="caption-5 text-ink-soft">
            <span className="caption-1 text-ink">Not metal</span> (ceramic, wood, plastic, glass). The file doesn&apos;t
            say, so it would show as metal: dark, with muddy colours. Leave it off only for bare stainless steel.
          </span>
        </label>
      )}
    </fieldset>
  );
}
