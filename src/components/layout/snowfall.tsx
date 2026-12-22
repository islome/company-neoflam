"use client";

import dynamic from "next/dynamic";
import { useSnowingHere } from "./use-snowing";

// Only downloaded when it is actually snowing.
const SnowCanvas = dynamic(() => import("./snow-canvas"), { ssr: false });
const FooterSnowCanvas = dynamic(() => import("./footer-snow-canvas"), { ssr: false });

/** Winter snow behind the page content. Dates and pages are set in config/season.ts. */
export function SeasonalSnow() {
  return useSnowingHere() ? <SnowCanvas /> : null;
}

/** White snow inside the red footer: it falls behind the links, breaks apart at the bottom and piles up. */
export function FooterSnow() {
  return useSnowingHere() ? <FooterSnowCanvas /> : null;
}
