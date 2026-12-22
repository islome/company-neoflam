"use client";

import { useSyncExternalStore } from "react";
import { newYear } from "@/config/season";

const dayOfYear = ([month, day]: number[]) => month * 100 + day; // enough to compare two dates

export function isNewYear(date = new Date()) {
  const today = dayOfYear([date.getMonth() + 1, date.getDate()]);
  const from = dayOfYear(newYear.from);
  const to = dayOfYear(newYear.to);
  return newYear.enabled && (from <= to ? today >= from && today <= to : today >= from || today <= to);
}

const never = () => () => {};

/** True during the New Year period (config/season.ts). False on the server. */
export const useNewYear = () => useSyncExternalStore(never, () => isNewYear(), () => false);
