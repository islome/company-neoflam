"use client";

import { motion, useReducedMotion } from "motion/react";

export type Layer = { key: "coating" | "body" | "base"; label: string; note: string };

/** Top and side colours of each layer: cream ceramic, light metal body, dark induction plate. */
const COLORS: Record<Layer["key"], { top: string; side: string; dot: string }> = {
  coating: { top: "#f1e6d3", side: "#d8c6a6", dot: "#e3d2b4" },
  body: { top: "#d9dde2", side: "#aab1b9", dot: "#c3c9d0" },
  base: { top: "#6d737a", side: "#4b5056", dot: "#5b6168" },
};

// An isometric plate: a rhombus top face and a thin front edge.
const W = 130; // half width
const H = 52; // half height of the top face
const CX = 170;
const top = (y: number) => `M${CX - W} ${y} L${CX} ${y - H} L${CX + W} ${y} L${CX} ${y + H} Z`;
const side = (y: number, t: number) =>
  `M${CX - W} ${y} L${CX} ${y + H} L${CX + W} ${y} L${CX + W} ${y + t} L${CX} ${y + H + t} L${CX - W} ${y + t} Z`;
const THICKNESS: Record<Layer["key"], number> = { coating: 8, body: 20, base: 10 };

/**
 * A cut-away of the pan wall that opens up when it scrolls into view: the layers start stacked as one wall,
 * then separate, and the legend beside them names each layer. With reduced motion it is shown open.
 */
export function CoatingLayers({
  layers,
  title,
  pfas,
}: {
  /** Top to bottom. */
  layers: Layer[];
  title: string;
  /** Struck-through "PFAS" line, shown for cookware, whose story already says it is PFAS-free. */
  pfas: { word: string; note: string } | null;
}) {
  const reduce = useReducedMotion();
  const gap = 64; // distance between separated layers
  const stacked = layers.map((l, i) => layers.slice(0, i).reduce((s, p) => s + THICKNESS[p.key], 0));
  const first = 92;
  const open = layers.map((_, i) => first + i * gap);
  const closed = layers.map((_, i) => first + (layers.length - 1) * gap * 0.5 + stacked[i]);
  const ease = [0.22, 1, 0.36, 1] as const;

  return (
    <figure className="flex h-full flex-col rounded-2xl bg-cream p-5 sm:p-6">
      <figcaption className="title-4 text-ink">{title}</figcaption>
      <div className="mt-4 grid flex-1 items-center gap-6 sm:grid-cols-[minmax(0,1fr)_minmax(0,12rem)]">
        <svg viewBox={`0 0 340 ${first + (layers.length - 1) * gap + H + 30}`} className="w-full" aria-hidden>
          {/* Drawn bottom first, so upper layers sit on top. */}
          {[...layers].reverse().map((layer) => {
            const i = layers.indexOf(layer);
            const c = COLORS[layer.key];
            return (
              <motion.g
                key={layer.key}
                initial={reduce ? false : { y: closed[i] - open[i] }}
                whileInView={{ y: 0 }}
                viewport={{ once: true, margin: "0px 0px -20% 0px" }}
                transition={{ duration: 1.1, ease, delay: 0.25 + (layers.length - 1 - i) * 0.08 }}
              >
                <path d={side(open[i], THICKNESS[layer.key])} fill={c.side} />
                <path d={top(open[i])} fill={c.top} />
                {layer.key === "coating" && (
                  // A few flecks: the stone-like look of Neoflam's ceramic coatings.
                  <g fill={c.side} opacity={0.7}>
                    <circle cx={CX - 40} cy={open[i] - 6} r={1.6} />
                    <circle cx={CX + 22} cy={open[i] - 20} r={1.2} />
                    <circle cx={CX + 58} cy={open[i] + 8} r={1.5} />
                    <circle cx={CX - 8} cy={open[i] + 22} r={1.1} />
                    <circle cx={CX - 76} cy={open[i] + 2} r={1.2} />
                  </g>
                )}
              </motion.g>
            );
          })}
        </svg>

        <ol className="flex flex-col gap-4">
          {pfas && (
            <motion.li
              className="flex items-start gap-3"
              initial={reduce ? false : { opacity: 0, x: 12 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, margin: "0px 0px -20% 0px" }}
              transition={{ duration: 0.6, ease, delay: 0.9 }}
            >
              <span className="relative mt-0.5 inline-flex shrink-0 items-center rounded-full border border-brand/40 px-2 py-0.5">
                <span className="caption-3 text-brand">{pfas.word}</span>
                {/* The strike draws across once the layers have opened. */}
                <motion.span
                  aria-hidden
                  className="absolute inset-x-1 top-1/2 h-[1.5px] origin-left -rotate-12 bg-brand"
                  initial={reduce ? false : { scaleX: 0 }}
                  whileInView={{ scaleX: 1 }}
                  viewport={{ once: true, margin: "0px 0px -20% 0px" }}
                  transition={{ duration: 0.45, ease, delay: 1.3 }}
                />
              </span>
              <span className="body-6 text-ink-soft">{pfas.note}</span>
            </motion.li>
          )}
          {layers.map((layer, i) => (
            <motion.li
              key={layer.key}
              className="flex items-start gap-3"
              initial={reduce ? false : { opacity: 0, x: 12 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, margin: "0px 0px -20% 0px" }}
              transition={{ duration: 0.6, ease, delay: 1 + i * 0.12 }}
            >
              <span aria-hidden className="mt-1.5 size-2.5 shrink-0 rounded-full" style={{ backgroundColor: COLORS[layer.key].dot }} />
              <span>
                <span className="caption-1 block text-ink">{layer.label}</span>
                <span className="body-6 block text-ink-soft">{layer.note}</span>
              </span>
            </motion.li>
          ))}
        </ol>
      </div>
    </figure>
  );
}
