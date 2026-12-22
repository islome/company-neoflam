"use client";

import { useCallback, useState } from "react";
import dynamic from "next/dynamic";
import { useReducedMotion } from "motion/react";
import { useNewYear } from "@/components/layout/use-new-year";

// Only downloaded when there is something to celebrate.
const FireworksCanvas = dynamic(() => import("./fireworks-canvas"), { ssr: false });

const key = (order: number) => `neoflam-fireworks-${order}`;

function alreadyShown(order: number) {
  try {
    return window.sessionStorage.getItem(key(order)) !== null;
  } catch {
    return false; // blocked storage: showing them twice is fine
  }
}

/**
 * About five seconds of fireworks for a completed order, during the New Year period only (config/season.ts).
 * Once per order, so reloading the page stays calm; never for visitors who asked for less motion.
 * Render it only in the browser, after the order's result is known.
 */
export function Fireworks({ order }: { order: number }) {
  const newYear = useNewYear();
  const reduce = useReducedMotion();
  const [done, setDone] = useState(() => alreadyShown(order));
  const finish = useCallback(() => {
    setDone(true);
    try {
      window.sessionStorage.setItem(key(order), "1");
    } catch {}
  }, [order]);
  return newYear && !reduce && !done ? <FireworksCanvas onEnd={finish} /> : null;
}
