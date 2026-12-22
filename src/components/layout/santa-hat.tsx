"use client";

import { useNewYear } from "./use-new-year";

/** Santa hat resting on the first letter of the header logo during the New Year period. Its parent must be `relative group`. */
export function SantaHat() {
  if (!useNewYear()) return null;
  return (
    <svg
      viewBox="0 0 60 44"
      aria-hidden
      className="pointer-events-none absolute -top-[17px] -left-[7px] h-[23px] w-auto origin-bottom -rotate-12 transition-transform duration-500 group-hover:-rotate-3"
    >
      {/* Cap: a cone whose tip flops over to the left */}
      <path d="M16 33C17 17 24 4 36 4c10 0 15 14 17 29Z" fill="#d81e2a" />
      <path d="M36 4C24 1 12 7 8 19c5-4 11-5 17-3C27 11 31 6 36 4Z" fill="#b3131d" />
      <path d="M41 9c4 5 6 13 7 21" fill="none" stroke="#f0636b" strokeWidth={2.5} strokeLinecap="round" />
      {/* Fur: the grey edge keeps the white visible on the white header */}
      <g fill="#fff" stroke="#b9c2cc" strokeWidth={1.5}>
        <circle cx={8} cy={21} r={6} />
        <rect x={11} y={30} width={46} height={11} rx={5.5} />
      </g>
    </svg>
  );
}
