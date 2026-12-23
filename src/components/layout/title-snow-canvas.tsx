"use client";

import { useEffect, useRef } from "react";
import { createSnowLoop } from "./snow-loop";
import { createHeat, type WarmWord } from "./title-heat";

const SKY = 64; // px above the title where flakes appear
const SIDE = 8; // px of spare room left and right
const RES = 2; // samples per CSS pixel when reading the letter shapes
const START_DELAY = 1300; // ms: titles that animate in have settled by then
const FILL_SECONDS = 14; // time until the letters are fully covered
const WARMTH = 24; // px around a warm word where the snow gets thinner
const BUMP = { radius: 7, height: 2.4 }; // px of snow one flake adds

/** One line of text, by column: where the letters' top edge is, how much snow lies there, and the most it holds. */
type Line = { top: Float32Array; snow: Float32Array; max: Float32Array; warm: WarmWord | null };
type Flake = { line: Line; column: number; y: number; speed: number; size: number; phase: number };

/**
 * Reads the top edge of every letter by drawing the heading's text, line by line, on a hidden canvas. Words inside an
 * element with `data-warm` stay free of snow and give off heat.
 */
function readLines(heading: HTMLElement, width: number): Line[] {
  const box = heading.getBoundingClientRect();
  const zoom = box.width / heading.offsetWidth || 1; // the heading may be scaled by a transform
  const rows = new Map<number, { char: string; x: number; y: number; width: number; font: string; warm: boolean }[]>();
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return [];
  let fontSize = 0;

  // Letter by letter, so letter spacing and line breaks match the page exactly.
  const range = document.createRange();
  const walker = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const style = getComputedStyle(node.parentElement!);
    const font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    fontSize = Math.max(fontSize, parseFloat(style.fontSize));
    ctx.font = font;
    const warm = node.parentElement!.closest("[data-warm]") !== null;
    const text = node.textContent ?? "";
    for (let i = 0; i < text.length; i++) {
      if (!text[i].trim()) continue;
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      const rect = range.getBoundingClientRect();
      if (!rect.width) continue;
      const y = (rect.top - box.top) / zoom + SKY + ctx.measureText(text[i]).fontBoundingBoxAscent;
      const row = Math.round(y / 8);
      const key = [row, row - 1, row + 1].find((k) => rows.has(k)) ?? row;
      if (!rows.has(key)) rows.set(key, []);
      const x = (rect.left - box.left) / zoom + SIDE;
      rows.get(key)!.push({ char: text[i], x, y, width: rect.width / zoom, font, warm });
    }
  }

  // Only as tall as one line of text: reading pixels back is slow, so there should be few of them.
  const above = Math.ceil(fontSize * 1.2);
  canvas.width = width * RES;
  canvas.height = Math.ceil(fontSize * 1.5) * RES;
  ctx.scale(RES, RES);
  return [...rows.values()].map((chars) => {
    const offset = Math.round(chars[0].y) - above;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const { char, x, y, font } of chars) {
      ctx.font = font;
      ctx.fillText(char, x, y - offset);
    }
    const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const top = new Float32Array(canvas.width).fill(NaN);
    for (let col = 0; col < canvas.width; col++) {
      for (let y = 0; y < canvas.height; y++) {
        if (data[(y * canvas.width + col) * 4 + 3] > 128) {
          top[col] = y / RES + offset;
          break;
        }
      }
    }
    const max = maxSnow(top, fontSize);
    const hot = chars.filter((c) => c.warm);
    if (!hot.length) return { top, snow: new Float32Array(canvas.width), max, warm: null };

    const left = Math.min(...hot.map((c) => c.x));
    const right = Math.max(...hot.map((c) => c.x + c.width));
    for (let col = 0; col < max.length; col++) {
      const distance = Math.max(left - col / RES, col / RES - right, 0);
      max[col] *= Math.min(1, distance / WARMTH);
    }
    const warm = { left, right, fontSize, top: (x: number) => top[Math.round(x * RES)] };
    return { top, snow: new Float32Array(canvas.width), max, warm };
  });
}

/** True where the letters' top edge breaks off: a gap between letters, or a drop too steep to hold snow. */
const isBreak = (top: Float32Array, a: number, b: number) => !(Math.abs(top[a] - top[b]) <= 2.5);

/** Snow is deepest in the middle of a letter and thins out to its edges, with gentle waves. */
function maxSnow(top: Float32Array, fontSize: number) {
  const max = new Float32Array(top.length);
  const depth = Math.min(9, Math.max(4.5, fontSize * 0.12));
  const seed = Math.random() * 10;
  for (let start = 0; start < top.length; ) {
    let end = start;
    while (end + 1 < top.length && !isBreak(top, end, end + 1)) end++;
    const half = (end - start) / 2;
    if (half > RES) {
      for (let col = start; col <= end; col++) {
        const edge = Math.min(1, Math.min(col - start, end - col) / Math.min(half, depth * RES));
        const wave = 0.85 + 0.15 * Math.sin(col / (5 * RES) + seed);
        max[col] = depth * Math.sqrt(edge) * wave * Math.min(1, half / (depth * RES));
      }
    }
    start = end + 1;
  }
  return max;
}

function land({ snow, max }: Line, column: number) {
  const reach = BUMP.radius * RES;
  for (let col = Math.max(0, column - reach); col <= Math.min(snow.length - 1, column + reach); col++) {
    const bump = BUMP.height * (0.5 + 0.5 * Math.cos(((col - column) / reach) * Math.PI));
    snow[col] = Math.min(max[col], snow[col] + bump);
  }
}

function drawSnow(ctx: CanvasRenderingContext2D, { top, snow }: Line) {
  for (let start = 0; start < top.length; ) {
    let end = start;
    while (end + 1 < top.length && !isBreak(top, end, end + 1)) end++;
    if (end > start) {
      const crest = new Path2D();
      const pile = new Path2D();
      let deepest = 0;
      for (let col = start; col <= end; col++) {
        const y = top[col] - snow[col];
        deepest = Math.max(deepest, snow[col]);
        if (col === start) crest.moveTo(col / RES, y);
        else crest.lineTo(col / RES, y);
      }
      if (deepest > 0.3) {
        pile.addPath(crest);
        // The snow also hangs a little over the letter, which makes it stand out against the dark text.
        for (let col = end; col >= start; col--) pile.lineTo(col / RES, top[col] + snow[col] * 0.55);
        pile.closePath();
        ctx.fillStyle = "#dcecfa";
        ctx.fill(pile);
        // Blue crest: white snow alone would vanish on a white page.
        ctx.strokeStyle = "#9cc3e6";
        ctx.lineWidth = Math.min(1.1, deepest * 0.18);
        ctx.stroke(crest);
      }
    }
    start = end + 1;
  }
}

/**
 * Lets it snow on the heading until its letters are covered, then stops working, unless a warm word keeps giving off
 * heat. It also waits while the heading is off screen. Returns a cleanup function.
 */
function snowOn(heading: HTMLElement, canvas: HTMLCanvasElement) {
  const width = heading.offsetWidth + SIDE * 2;
  const height = heading.offsetHeight + SKY;
  const density = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(width * density);
  canvas.height = Math.round(height * density);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};

  const lines = readLines(heading, width);
  // Every place that can still take snow; flakes aim for these.
  const openSpots = () =>
    lines.flatMap((line) => {
      const spots: { line: Line; column: number }[] = [];
      for (let column = 0; column < line.max.length; column += RES) {
        if (line.max[column] > 0.5 && line.snow[column] < line.max[column] * 0.9) spots.push({ line, column });
      }
      return spots;
    });

  const volume = lines.reduce((sum, { max }) => sum + max.reduce((a, b) => a + b, 0) / RES, 0);
  const perSecond = Math.min(40, (volume * 1.5) / (BUMP.radius * BUMP.height) / FILL_SECONDS);
  let spots = openSpots();
  // The last few gaps stay open: otherwise the final flakes would all pour into the same spot.
  const enough = spots.length * 0.08;
  const total = spots.length || 1;
  let heats = lines.flatMap(({ warm }) => (warm ? [createHeat(warm)] : []));
  let settled: HTMLCanvasElement | null = null; // picture of the finished snow, so the heat does not redraw it every frame
  let flakes: Flake[] = [];
  let due = 0;

  const draw = (dt: number) => {
    // Fewer flakes as the letters fill up.
    for (due += dt * perSecond * Math.max(0.3, spots.length / total); due >= 1 && spots.length > enough; due--) {
      const spot = spots[Math.floor(Math.random() * spots.length)];
      flakes.push({
        ...spot,
        y: Math.random() * 12,
        speed: 45 + Math.random() * 35,
        size: 1.2 + Math.random() * 1.6,
        phase: Math.random() * 6,
      });
    }

    let landed = false;
    flakes = flakes.filter((flake) => {
      flake.y += flake.speed * dt;
      if (flake.y < flake.line.top[flake.column] - flake.line.snow[flake.column]) return true;
      land(flake.line, flake.column);
      landed = true;
      return false;
    });
    if (landed) spots = openSpots();

    ctx.setTransform(density, 0, 0, density, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const falling = spots.length > enough || flakes.length > 0;
    if (settled) ctx.drawImage(settled, 0, 0, width, height);
    else {
      for (const line of lines) drawSnow(ctx, line);
      if (!falling && heats.length) {
        settled = document.createElement("canvas");
        settled.width = canvas.width;
        settled.height = canvas.height;
        settled.getContext("2d")?.drawImage(canvas, 0, 0);
      }
    }
    for (const heat of heats) heat(ctx, dt);
    ctx.fillStyle = "#8fb8dc";
    for (const { line, column, y, size, phase } of flakes) {
      // Sways on the way down and steadies just before it lands.
      const sway = Math.sin(y / 14 + phase) * Math.min(5, (line.top[column] - y) / 8);
      ctx.globalAlpha = Math.min(1, y / 20);
      ctx.beginPath();
      ctx.arc(column / RES + sway, y, size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    return falling || heats.length > 0;
  };

  // Slow device: skip the falling and the heat, and show the finished snow.
  const loop = createSnowLoop(draw, () => {
    for (const { snow, max } of lines) max.forEach((depth, column) => (snow[column] = depth * 0.9));
    flakes = [];
    spots = [];
    heats = [];
  });
  const seen = new IntersectionObserver((entries) => {
    const entry = entries[entries.length - 1]; // the newest
    if (entry.isIntersecting && (spots.length > enough || flakes.length || heats.length)) loop.play();
    else loop.pause();
  });
  seen.observe(heading);
  return () => {
    seen.disconnect();
    loop.pause();
  };
}

/** Browser only: loaded by title-snow.tsx when it is snowing. */
export default function TitleSnowCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const heading = canvas?.parentElement;
    if (!canvas || !heading) return;
    let stop = () => {};
    let timer: ReturnType<typeof setTimeout>;
    let run = 0; // only the newest start counts

    const restart = (delay: number) => {
      const current = ++run;
      stop();
      clearTimeout(timer);
      canvas.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height);
      timer = setTimeout(async () => {
        await document.fonts.ready;
        // The first time a font is drawn on a canvas takes a moment, so that waits until the browser has time.
        if ("requestIdleCallback" in window) await new Promise((ready) => requestIdleCallback(ready, { timeout: 3000 }));
        if (current === run) stop = snowOn(heading, canvas);
      }, delay);
    };

    // Start over when the title wraps differently or its words change (for example a new catalog filter).
    let size = `${heading.offsetWidth}x${heading.offsetHeight}`;
    const resized = new ResizeObserver(() => {
      const next = `${heading.offsetWidth}x${heading.offsetHeight}`;
      if (next === size) return;
      size = next;
      restart(300);
    });
    const reworded = new MutationObserver(() => restart(300));
    resized.observe(heading);
    reworded.observe(heading, { childList: true, characterData: true, subtree: true });
    restart(START_DELAY);

    return () => {
      run++;
      clearTimeout(timer);
      stop();
      resized.disconnect();
      reworded.disconnect();
    };
  }, []);

  return (
    <canvas ref={ref} aria-hidden className="pointer-events-none absolute max-w-none" style={{ top: -SKY, left: -SIDE }} />
  );
}
