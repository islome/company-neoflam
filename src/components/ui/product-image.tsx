"use client";

import Image, { type ImageProps } from "next/image";
import { useEffect, useState } from "react";

/**
 * next/image for product photos, with a friendly fallback: if the photo can't load
 * (weak connection, missing file), a 🥘 sits in the middle of the frame instead of
 * the browser's broken-image "?" icon. A failed photo gets one more try a moment later,
 * this time as the original file, in case only the resized one is unavailable. Use it like next/image with `fill`;
 * the parent provides the size and background.
 */
/** Product photos are sent at quality 90 (allowed in next.config.ts `images.qualities`), not the default 75. */
const PRODUCT_QUALITY = 90;

export function ProductImage({ onError, alt, quality = PRODUCT_QUALITY, ...props }: ImageProps) {
  // Per photo: failed once and waiting, trying again, or given up. A new src starts clean.
  const [state, setState] = useState<{ src: ImageProps["src"]; stage: "waiting" | "retrying" | "failed" } | null>(null);
  const stage = state?.src === props.src ? state.stage : null;

  useEffect(() => {
    if (stage !== "waiting") return;
    const id = setTimeout(() => setState({ src: props.src, stage: "retrying" }), 1500);
    return () => clearTimeout(id);
  }, [stage, props.src]);

  // While waiting for the retry the frame stays empty (its backdrop shows), not a flash of the fallback.
  if (stage === "waiting") return null;

  if (stage === "failed") {
    return (
      <span role="img" aria-label={alt} className="absolute inset-0 [container-type:size]">
        <span aria-hidden className="grid size-full place-items-center text-[28cqmin] leading-none select-none">
          🥘
        </span>
      </span>
    );
  }

  return (
    <Image
      key={stage ?? "first"}
      {...props}
      alt={alt}
      quality={quality}
      unoptimized={stage === "retrying" || props.unoptimized}
      onError={(e) => {
        setState({ src: props.src, stage: stage === "retrying" ? "failed" : "waiting" });
        onError?.(e);
      }}
    />
  );
}
