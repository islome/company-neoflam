"use client";

import { useEffect, useRef } from "react";
import { createSnowLoop } from "@/components/layout/snow-loop";

// The page is white, so the sparks are strong colours; pale ones would not show.
const COLORS = ["#c71721", "#efb52c", "#007d48", "#2f6fd0", "#e2559b"];
const MAX_DENSITY = 2;
const GRAVITY = 150; // px/s²
const DRAG = 1.7; // how quickly sparks lose their speed

/** When each rocket starts (seconds) and where it bursts (share of the width and height). Mostly beside the text. */
const SHOW = [
  { at: 0.1, x: 0.22, y: 0.3 },
  { at: 0.45, x: 0.79, y: 0.24 },
  { at: 1.0, x: 0.5, y: 0.15 },
  { at: 1.5, x: 0.14, y: 0.46 },
  { at: 1.8, x: 0.86, y: 0.44 },
  { at: 2.4, x: 0.33, y: 0.2 },
  { at: 2.6, x: 0.68, y: 0.2 },
];
const RISE = 0.65; // seconds from the bottom of the screen to the burst

type Rocket = { at: number; x: number; y: number; color: string };
type Spark = { x: number; y: number; vx: number; vy: number; age: number; life: number; color: string; size: number };

const between = (min: number, max: number) => min + Math.random() * (max - min);
const pick = () => COLORS[Math.floor(Math.random() * COLORS.length)];

function startFireworks(canvas: HTMLCanvasElement, onEnd: () => void) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};
  const density = Math.min(MAX_DENSITY, window.devicePixelRatio || 1);
  const width = canvas.offsetWidth;
  const height = canvas.offsetHeight;
  canvas.width = Math.round(width * density);
  canvas.height = Math.round(height * density);
  ctx.scale(density, density);
  ctx.lineCap = "round";

  const small = width < 768;
  let rockets: Rocket[] = SHOW.map((r) => ({ at: r.at, x: r.x * width, y: r.y * height, color: pick() }));
  let sparks: Spark[] = [];
  let time = 0;

  const burst = (rocket: Rocket) => {
    const count = small ? 45 : 80;
    const power = small ? 260 : 400;
    const second = pick();
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + between(-0.05, 0.05);
      const speed = power * Math.sqrt(between(0.08, 1)); // fills the ball evenly instead of drawing a ring
      sparks.push({
        x: rocket.x,
        y: rocket.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        age: 0,
        life: between(0.9, 1.7),
        color: i % 3 ? rocket.color : second,
        size: between(1.5, 3),
      });
    }
  };

  const line = (x1: number, y1: number, x2: number, y2: number) => {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  };

  const draw = (dt: number) => {
    time += dt;
    ctx.clearRect(0, 0, width, height);

    rockets = rockets.filter((rocket) => {
      const progress = (time - rocket.at) / RISE;
      if (progress < 0) return true;
      if (progress >= 1) {
        burst(rocket);
        return false;
      }
      const eased = 1 - (1 - progress) ** 2;
      const y = height + (rocket.y - height) * eased;
      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = rocket.color;
      ctx.lineWidth = 2.5;
      line(rocket.x, y, rocket.x, y + 34 * (1 - progress) + 4);
      return true;
    });

    const slow = Math.exp(-DRAG * dt);
    sparks = sparks.filter((s) => (s.age += dt) < s.life);
    for (const s of sparks) {
      s.vx *= slow;
      s.vy = s.vy * slow + GRAVITY * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      ctx.globalAlpha = Math.min(1, (1 - s.age / s.life) * 1.6);
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.size;
      line(s.x - s.vx * 0.06, s.y - s.vy * 0.06, s.x, s.y); // a short tail behind each spark
    }

    if (rockets.length || sparks.length) return true;
    onEnd();
    return false;
  };

  // Slow device: no more rockets, just let the sparks already in the air fade.
  const loop = createSnowLoop(draw, () => {
    rockets = [];
  });
  loop.play();
  return loop.pause;
}

/** Browser only: loaded by fireworks.tsx. Lies over the page but never catches clicks. */
export default function FireworksCanvas({ onEnd }: { onEnd: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => (ref.current ? startFireworks(ref.current, onEnd) : undefined), [onEnd]);
  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 z-40 size-full" />;
}
