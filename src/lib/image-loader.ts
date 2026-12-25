"use client";

/**
 * next/image asks our own /api/image for resized photos instead of Vercel's image optimizer: that one has a monthly
 * limit, and once it is used up every new photo fails with "402 Payment Required" (seen December 2026).
 * Set as `images.loaderFile` in next.config.ts, so it applies to every <Image>.
 */
export default function imageLoader({ src, width, quality }: { src: string; width: number; quality?: number }) {
  // Vector files look the same at any size.
  if (/\.svg($|\?)/i.test(src)) return src;
  return `/api/image?url=${encodeURIComponent(src)}&w=${width}&q=${quality ?? 75}`;
}
