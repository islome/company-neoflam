/**
 * The heat of a warm word in a snowy title: warm air and sparks rise from it, and flakes melt above it.
 * Its glow is in globals.css (`data-warm`).
 */

/** Where a warm word is, in canvas px. `top` gives the letters' top edge at an x position (NaN between letters). */
export type WarmWord = { left: number; right: number; fontSize: number; top: (x: number) => number };

const FLAKES = 5; // per second and per 100 px of word
const WISPS = 4.5;
const SPARKS = 1.6;
const MELT_FROM = 30; // px above the letters where a flake starts to melt
const MELT_BY = 5; // and where nothing is left of it

type Flake = { x: number; y: number; ground: number; speed: number; size: number; phase: number };
type Wisp = { x: number; y: number; age: number; life: number; height: number; phase: number };
type Spark = { x: number; y: number; age: number; life: number; speed: number; phase: number; size: number };

const between = (min: number, max: number) => min + Math.random() * (max - min);

export function createHeat(word: WarmWord) {
  const { left, right, fontSize } = word;
  const width = right - left;
  let flakes: Flake[] = [];
  let wisps: Wisp[] = [];
  let sparks: Spark[] = [];
  let time = 0;

  /** A random spot on top of a letter, or null when it hits a gap. */
  const spot = () => {
    const x = between(left, right);
    const y = word.top(x);
    return Number.isNaN(y) ? null : { x, y };
  };
  const happens = (perSecond: number, dt: number) => Math.random() < perSecond * (width / 100) * dt;

  return (ctx: CanvasRenderingContext2D, dt: number) => {
    time += dt;

    if (happens(FLAKES, dt)) {
      const at = spot();
      if (at) flakes.push({ x: at.x, y: between(0, 12), ground: at.y, speed: between(45, 80), size: between(1.2, 2.8), phase: between(0, 6) });
    }
    if (happens(WISPS, dt)) {
      const at = spot();
      if (at) wisps.push({ ...at, age: 0, life: between(1.6, 2.6), height: fontSize * between(0.6, 1), phase: between(0, 6) });
    }
    if (happens(SPARKS, dt)) {
      const at = spot();
      if (at) sparks.push({ ...at, age: 0, life: between(0.9, 1.6), speed: between(22, 40), phase: between(0, 6), size: between(0.8, 1.5) });
    }

    // Warm air: wavy streaks that rise, stretch and fade, with soft ends.
    wisps = wisps.filter((w) => (w.age += dt) < w.life);
    for (const { x, y, age, life, height, phase } of wisps) {
      const progress = age / life;
      const foot = y - height * progress * 0.55;
      const length = height * (0.5 + 0.5 * progress);
      ctx.beginPath();
      for (let i = 0; i <= 14; i++) {
        const up = (length * i) / 14;
        const wave = Math.sin((foot - up) / 7 + phase + time * 2) * (0.8 + 2.2 * (i / 14));
        if (i) ctx.lineTo(x + wave, foot - up);
        else ctx.moveTo(x + wave, foot);
      }
      const fade = ctx.createLinearGradient(0, foot, 0, foot - length);
      fade.addColorStop(0, "rgba(240,96,24,0)");
      fade.addColorStop(0.3, "rgba(240,96,24,1)");
      fade.addColorStop(1, "rgba(250,150,60,0)");
      ctx.strokeStyle = fade;
      // Wide faint lines under thinner ones look blurred, without a costly filter.
      for (const [lineWidth, alpha] of [[9, 0.06], [5.5, 0.09], [2.5, 0.16]]) {
        ctx.lineWidth = lineWidth;
        ctx.globalAlpha = alpha * Math.sin(progress * Math.PI);
        ctx.stroke();
      }
    }

    sparks = sparks.filter((s) => (s.age += dt) < s.life);
    ctx.fillStyle = "#f58220";
    for (const s of sparks) {
      s.y -= s.speed * dt;
      ctx.globalAlpha = (1 - s.age / s.life) * 0.9;
      ctx.beginPath();
      ctx.arc(s.x + Math.sin(s.age * 5 + s.phase) * 3, s.y, s.size, 0, Math.PI * 2);
      ctx.fill();
    }

    // Snow that comes too close shrinks to nothing.
    ctx.fillStyle = "#8fb8dc";
    flakes = flakes.filter((f) => (f.y += f.speed * dt) < f.ground - MELT_BY);
    for (const { x, y, ground, size, phase } of flakes) {
      const left = Math.min(1, (ground - MELT_BY - y) / (MELT_FROM - MELT_BY));
      ctx.globalAlpha = Math.min(1, y / 20) * left;
      ctx.beginPath();
      ctx.arc(x + Math.sin(y / 14 + phase) * 4, y, size * (0.3 + 0.7 * left), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  };
}
