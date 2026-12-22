"use client";

import { useEffect } from "react";
import dynamic from "next/dynamic";
import { useSnowingHere } from "./use-snowing";

// Only downloaded when it is actually snowing.
const SnowCanvas = dynamic(() => import("./snow-canvas"), { ssr: false });
const FooterSnowCanvas = dynamic(() => import("./footer-snow-canvas"), { ssr: false });

/**
 * Winter snow behind the page content. Dates and pages are set in config/season.ts.
 * Also marks the page with `data-winter`, which turns on the winter styles in globals.css (frost on product cards).
 */
export function SeasonalSnow() {
  const snowing = useSnowingHere();
  useEffect(() => {
    document.documentElement.toggleAttribute("data-winter", snowing);
  }, [snowing]);
  return snowing ? <SnowCanvas /> : null;
}

/** White snow inside the red footer: it falls behind the links, breaks apart at the bottom and piles up. */
export function FooterSnow() {
  return useSnowingHere() ? <FooterSnowCanvas /> : null;
}
