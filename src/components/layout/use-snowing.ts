"use client";

import { useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { snow } from "@/config/season";

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

function subscribe(onChange: () => void) {
  const query = window.matchMedia(REDUCED_MOTION);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

const isSnowing = () =>
  snow.enabled && snow.months.includes(new Date().getMonth() + 1) && !window.matchMedia(REDUCED_MOTION).matches;

/** True in the snow months (config/season.ts), unless the visitor asked for less motion. False on the server. */
export const useSnowing = () => useSyncExternalStore(subscribe, isSnowing, () => false);

/** Same, but also false on the pages listed in `hiddenOn` (config/season.ts). */
export function useSnowingHere() {
  const section = usePathname().split("/")[2] ?? "";
  return useSnowing() && !snow.hiddenOn.includes(section);
}
