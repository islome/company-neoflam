"use client";

import { useEffect, useRef } from "react";
import { createSnowLoop } from "./snow-loop";
import { drawCrystal, drawDot } from "./snow-shapes";

// The pages are white, so the flakes are icy blue: white ones would not show.
const FLAKE_COLOR = "#8fb8dc";
const MAX_DENSITY = 1.5; // sharp enough for soft flakes, with far fewer pixels to draw than full retina

type Flake = { x: number; y: number; size: number; speed: number; wind: number; phase: number; angle: number; spin: number; alpha: number; image: HTMLCanvasElement };

const between = (min: number, max: number) => min + Math.random() * (max - min);

function startSnow(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};
  const density = Math.min(MAX_DENSITY, window.devicePixelRatio || 1);
  const crystal = drawCrystal(FLAKE_COLOR);
  const images = [crystal, crystal, drawDot(FLAKE_COLOR)]; // two crystals for every dot
  let width = canvas.offsetWidth;
  let height = canvas.offsetHeight;
  let time = 0;

  let flakes = Array.from({ length: width < 768 ? 35 : 90 }, (): Flake => ({
    x: between(0, width),
    y: between(-height, 0), // the first flakes drift in from the top
    size: between(12, 26),
    speed: between(42, 102),
    wind: between(-20, 32),
    phase: between(0, Math.PI * 2),
    angle: between(0, Math.PI * 2),
    spin: between(-0.5, 0.5),
    alpha: between(0.45, 0.95),
    image: images[Math.floor(Math.random() * images.length)],
  }));

  const clear = () => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  };

  const draw = (dt: number) => {
    time += dt;
    clear();
    for (const flake of flakes) {
      const { size, image } = flake;
      flake.y += flake.speed * dt;
      if (flake.y > height + size) {
        flake.y = -size;
        flake.x = between(0, width);
      }
      flake.x += (flake.wind + Math.sin(time * 0.6 + flake.phase) * 12) * dt;
      if (flake.x > width + size) flake.x = -size;
      else if (flake.x < -size) flake.x = width + size;
      flake.angle += flake.spin * dt;
      if (flake.y < -size) continue;
      const cos = Math.cos(flake.angle) * density;
      const sin = Math.sin(flake.angle) * density;
      ctx.setTransform(cos, sin, -sin, cos, flake.x * density, flake.y * density);
      ctx.globalAlpha = flake.alpha;
      ctx.drawImage(image, -size / 2, -size / 2, size, size);
    }
  };

  // Slow device: first half the flakes, then no snow at all.
  let lighter = false;
  const loop = createSnowLoop(draw, () => {
    if (lighter) {
      loop.pause();
      clear();
    }
    lighter = true;
    flakes = flakes.slice(0, Math.ceil(flakes.length / 2));
  });

  const fit = () => {
    width = canvas.offsetWidth;
    height = canvas.offsetHeight;
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
  };
  const resized = new ResizeObserver(() => {
    if (canvas.offsetWidth !== width || canvas.offsetHeight !== height) fit();
  });
  fit();
  resized.observe(canvas);
  loop.play();
  return () => {
    resized.disconnect();
    loop.pause();
  };
}

/** Browser only: loaded by snowfall.tsx when it is snowing. */
export default function SnowCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => (ref.current ? startSnow(ref.current) : undefined), []);
  // h-lvh: as tall as the screen without the phone's address bar, so the size stays the same when that bar slides
  // in and out while scrolling (a new size clears the canvas).
  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-x-0 top-0 -z-10 h-lvh w-full" />;
}
