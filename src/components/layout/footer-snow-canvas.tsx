"use client";

import { useEffect, useRef } from "react";
import { createSnowLoop } from "./snow-loop";
import { PLOW, drawPlow } from "./snow-plow";
import { drawCrystal, drawDot } from "./snow-shapes";

const STEP = 4; // px between the points that make up the snowdrift
const BUMP = { radius: 48, height: 4 }; // px of snow one flake adds
const GRAVITY = 220; // px per second squared, for flying pieces of snow
const CLEARED = 2; // px of snow the machine leaves behind
const SHOVED = 0.45; // share of the snow the blade pushes ahead; the rest goes up the chute
const STEEPEST = 3.3; // px of height per STEP that snow can hold before it slides (about 40 degrees)
const HEAP = 40; // points ahead of the blade where the snow moves
const FIRST_TRIP = 2.5; // seconds until the machine first shows up
const REST = 5; // least seconds between two trips

type Flake = { x: number; y: number; size: number; speed: number; wind: number; angle: number; spin: number; alpha: number; image: HTMLCanvasElement };
type Piece = { x: number; y: number; vx: number; vy: number; size: number; life: number; fade: number };
/** The snow-clearing machine: `x` is its middle, `way` is 1 (to the right) or -1 (to the left). */
type Trip = { x: number; way: 1 | -1; distance: number };

const between = (min: number, max: number) => min + Math.random() * (max - min);

/** Runs the snow, and the machine that clears it, in a box of this size. `play` and `pause` keep the snowdrift as it is. */
function createSnow(canvas: HTMLCanvasElement, width: number, height: number) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const density = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(width * density);
  canvas.height = Math.round(height * density);

  const crystal = drawCrystal("#ffffff");
  const images = [crystal, crystal, drawDot("#ffffff")];

  // The drift's final shape: low waves that stay inside the footer's bottom padding.
  const seed = Math.random() * 10;
  const max = Float32Array.from({ length: Math.ceil(width / STEP) + 1 }, (_, i) => {
    const x = i * STEP;
    return 22 + 9 * Math.sin(x / 95 + seed) + 5 * Math.sin(x / 41 + seed * 2);
  });
  const drift = max.map((m) => m * 0.6); // some snow is already there, so the machine has work to do

  const newFlake = (y: number): Flake => ({
    x: between(0, width),
    y,
    size: between(10, 22),
    speed: between(40, 95),
    wind: between(-14, 20),
    angle: between(0, Math.PI * 2),
    spin: between(-0.6, 0.6),
    alpha: between(0.3, 0.65), // see-through, so the white links stay easy to read
    image: images[Math.floor(Math.random() * images.length)],
  });
  const count = Math.round(Math.min(80, Math.max(24, width / 18)));
  let flakes = Array.from({ length: count }, () => newFlake(between(-height * 0.3, height * 0.8)));
  let pieces: Piece[] = [];

  const surface = (x: number) => height - drift[Math.min(drift.length - 1, Math.max(0, Math.round(x / STEP)))];

  /** The flake breaks into small pieces and the drift under it grows. */
  const collapse = ({ x, size }: Flake) => {
    const y = surface(x);
    for (let i = 0; i < 5; i++) {
      pieces.push({ x, y, vx: between(-45, 45), vy: between(-75, -25), size: between(0.08, 0.14) * size, life: 1, fade: 1.4 });
    }
    const reach = BUMP.radius / STEP;
    const center = Math.round(x / STEP);
    for (let i = Math.max(0, center - reach); i <= Math.min(drift.length - 1, center + reach); i++) {
      const bump = BUMP.height * (0.5 + 0.5 * Math.cos(((i - center) / reach) * Math.PI));
      if (drift[i] < max[i]) drift[i] = Math.min(max[i], drift[i] + bump); // the machine's heap may be higher
    }
  };

  // The machine crosses the footer, waits for new snow to pile up, then comes back the other way.
  const scale = width < 768 ? 0.85 : 1;
  const plowSpeed = Math.max(40, width / 15);
  let trip: Trip | null = null;
  let nextWay: Trip["way"] = 1;
  let rest = FIRST_TRIP;
  let time = 0;
  let spray = 0;

  /** The first point of the snowdrift ahead of the blade. */
  const firstAhead = ({ x, way }: Trip) => {
    const blade = (x + way * PLOW.front * scale) / STEP;
    return way === 1 ? Math.floor(blade) + 1 : Math.ceil(blade) - 1;
  };

  /** The blade pushes snow into a heap ahead of it, which slides when it gets too steep. Returns what the chute takes. */
  const pushSnow = (removed: number, first: number, way: Trip["way"]) => {
    // Lands in random spots, so the heap is lumpy. What is pushed past the edge of the footer is gone.
    for (let lump = 0; lump < 6; lump++) {
      const spot = first + way * Math.floor(between(2, 13));
      for (const [i, share] of [[spot - 1, 0.25], [spot, 0.5], [spot + 1, 0.25]]) {
        if (i >= 0 && i < drift.length) drift[i] += ((removed * SHOVED) / 6) * share;
      }
    }
    let taken = removed * (1 - SHOVED);
    for (let ahead = 0; ahead < HEAP; ahead++) {
      const i = first + way * ahead;
      if (i < 0 || i >= drift.length) break;
      // The machine eats the snow right at the blade, so the heap leans back towards it.
      const highest = PLOW.blade * scale + ahead * STEEPEST;
      if (drift[i] > highest) {
        taken += drift[i] - highest;
        drift[i] = highest;
      }
    }
    for (let pass = 0; pass < 3; pass++) {
      for (let ahead = 0; ahead < HEAP; ahead++) {
        const near = first + way * ahead;
        const far = near + way;
        if (Math.min(near, far) < 0 || Math.max(near, far) >= drift.length) break;
        const step = drift[near] - drift[far];
        const slide = (Math.abs(step) - STEEPEST) / 2;
        if (slide <= 0) continue;
        drift[near] -= Math.sign(step) * slide;
        drift[far] += Math.sign(step) * slide;
      }
    }
    return taken;
  };

  const drivePlow = (dt: number) => {
    if (!trip) {
      rest -= dt;
      const deepEnough = drift.reduce((a, b) => a + b, 0) >= max.reduce((a, b) => a + b, 0) * 0.55;
      if (rest > 0 || !deepEnough) return;
      const start = PLOW.front * scale;
      trip = { x: nextWay === 1 ? -start : width + start, way: nextWay, distance: 0 };
    }
    const { way } = trip;
    const bladeBefore = trip.x + way * PLOW.front * scale;
    trip.x += way * plowSpeed * dt;
    trip.distance += plowSpeed * dt;
    const blade = trip.x + way * PLOW.front * scale;

    // Clear the snow the blade passed over in this frame.
    let removed = 0;
    const from = Math.max(0, Math.floor(Math.min(bladeBefore, blade) / STEP));
    const to = Math.min(drift.length - 1, Math.ceil(Math.max(bladeBefore, blade) / STEP));
    for (let i = from; i <= to; i++) {
      if (way * (i * STEP - blade) > 0 || drift[i] <= CLEARED) continue;
      const left = CLEARED + Math.random() * 1.5; // never perfectly clean
      removed += Math.max(0, drift[i] - left);
      drift[i] = Math.min(drift[i], left);
    }
    const first = firstAhead(trip);
    const taken = pushSnow(removed, first, way);

    // Crumbs roll down the front of the heap.
    const crumbs = first + way * Math.floor(between(4, 14));
    if (drift[crumbs] > 12 && Math.random() < dt * 22) {
      pieces.push({
        x: crumbs * STEP,
        y: height - drift[crumbs] - 1,
        vx: way * (plowSpeed + between(10, 60)),
        vy: between(-55, -15),
        size: between(1, 2.8),
        life: 1,
        fade: 0.7,
      });
    }

    // ...and throw it out of the chute, ahead of the machine.
    spray = Math.min(12, spray + taken * 0.5);
    const out = Math.min(spray, 130 * dt);
    spray -= out;
    for (let i = 0; i < Math.floor(out + Math.random()); i++) {
      pieces.push({
        x: trip.x + way * PLOW.chute.x * scale,
        y: height + PLOW.chute.y * scale,
        vx: way * between(70, 170),
        vy: between(-130, -60),
        size: between(0.8, 2.6),
        life: 1,
        fade: 0.9,
      });
    }

    if (way === 1 ? trip.x - PLOW.back * scale > width : trip.x + PLOW.back * scale < 0) {
      trip = null;
      nextWay = way === 1 ? -1 : 1;
      rest = REST;
    }
  };

  /** Snow that lies against the curved blade, up to the first point of the drift. */
  const drawBladeSnow = (current: Trip) => {
    const { way } = current;
    const first = firstAhead(current);
    const snow = drift[first] ?? 0;
    if (snow <= CLEARED) return;
    const tip = current.x + way * PLOW.front * scale;
    const top = Math.min(snow, PLOW.blade * scale);
    ctx.beginPath();
    ctx.moveTo(tip, height);
    ctx.quadraticCurveTo(tip - way * 11 * scale, height - top * 0.4, tip - way * 8 * scale, height - top);
    ctx.lineTo(first * STEP, height - snow);
    ctx.lineTo(first * STEP, height);
    ctx.fill();
  };

  /** Pale clods that turn over inside the heap: plain white would look like it stands still. */
  const drawClods = (current: Trip) => {
    const { way } = current;
    const tip = current.x + way * PLOW.front * scale;
    ctx.fillStyle = "#c3d6e8";
    for (let i = 0; i < 14; i++) {
      const turn = (i / 14 + time * 0.55) % 1; // up along the blade, over the top and down the front
      const x = tip + way * (turn * 46 + (i % 3) * 3) * scale;
      const snow = height - surface(x);
      if (x < 0 || x > width || snow < 9) continue;
      const size = 1.2 + (i % 4) * 0.5;
      const y = height - Math.min(snow - size - 1.5, snow * (0.25 + 0.65 * Math.sin(turn * Math.PI)));
      ctx.globalAlpha = Math.sin(turn * Math.PI) * 0.6;
      ctx.beginPath();
      ctx.ellipse(x, y, size * 1.4, size, turn * 5 * way, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  };

  const draw = (dt: number) => {
    time += dt;
    drivePlow(dt);
    ctx.setTransform(density, 0, 0, density, 0, 0);
    ctx.clearRect(0, 0, width, height);

    flakes.forEach((flake, i) => {
      flake.y += flake.speed * dt;
      flake.x = (flake.x + flake.wind * dt + width) % width;
      flake.angle += flake.spin * dt;
      if (flake.y >= surface(flake.x)) {
        collapse(flake);
        flakes[i] = newFlake(-20);
        return;
      }
      ctx.save();
      ctx.globalAlpha = flake.alpha;
      ctx.translate(flake.x, flake.y);
      ctx.rotate(flake.angle);
      ctx.drawImage(flake.image, -flake.size / 2, -flake.size / 2, flake.size, flake.size);
      ctx.restore();
    });

    ctx.fillStyle = "#ffffff";
    pieces = pieces.filter((piece) => {
      piece.vy += GRAVITY * dt;
      piece.x += piece.vx * dt;
      piece.y += piece.vy * dt;
      piece.life -= dt * piece.fade;
      if (piece.life <= 0 || piece.y > surface(piece.x) + 2) return false;
      ctx.globalAlpha = piece.life;
      ctx.beginPath();
      ctx.arc(piece.x, piece.y, piece.size, 0, Math.PI * 2);
      ctx.fill();
      return true;
    });
    ctx.globalAlpha = 1;

    if (trip) {
      ctx.save();
      ctx.translate(trip.x, height - CLEARED);
      ctx.scale(trip.way * scale, scale);
      drawPlow(ctx, trip.distance / scale, time);
      ctx.restore();
    }

    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.moveTo(0, height);
    drift.forEach((snow, i) => ctx.lineTo(i * STEP, height - snow));
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fill();
    if (trip) {
      drawBladeSnow(trip);
      drawClods(trip);
    }
  };

  // Slow device: first half the flakes, then no snow at all.
  let lighter = false;
  let stopped = false;
  const loop = createSnowLoop(draw, () => {
    if (lighter) {
      stopped = true;
      loop.pause();
      ctx.clearRect(0, 0, width, height);
    }
    lighter = true;
    flakes = flakes.slice(0, Math.ceil(flakes.length / 2));
  });

  return {
    play() {
      if (!stopped) loop.play();
    },
    pause: loop.pause,
  };
}

/** Browser only: loaded by snowfall.tsx when it is snowing. Fills the footer, behind its content. */
export default function FooterSnowCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let snow: ReturnType<typeof createSnow> = null;
    let visible = false;
    let size = "";

    const resized = new ResizeObserver(() => {
      const { offsetWidth: width, offsetHeight: height } = canvas;
      if (!width || !height || size === `${width}x${height}`) return;
      size = `${width}x${height}`;
      snow?.pause();
      snow = createSnow(canvas, width, height);
      if (visible) snow?.play();
    });
    // Runs only while the footer is on screen.
    const seen = new IntersectionObserver((entries) => {
      const entry = entries[entries.length - 1]; // the newest
      visible = entry.isIntersecting;
      if (visible) snow?.play();
      else snow?.pause();
    });
    resized.observe(canvas);
    seen.observe(canvas);

    return () => {
      resized.disconnect();
      seen.disconnect();
      snow?.pause();
    };
  }, []);

  return <canvas ref={ref} aria-hidden className="pointer-events-none absolute inset-0 -z-10 size-full" />;
}
