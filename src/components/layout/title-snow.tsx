"use client";

import dynamic from "next/dynamic";
import { useSnowing } from "./use-snowing";

const TitleSnowCanvas = dynamic(() => import("./title-snow-canvas"), { ssr: false });

/**
 * Snowflakes that land on a title and pile up on its letters. Put it inside the heading, next to the text, and
 * give the heading `relative`. Same season as the background snow (config/season.ts).
 */
export function TitleSnow() {
  return useSnowing() ? <TitleSnowCanvas /> : null;
}
