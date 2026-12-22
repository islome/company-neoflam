"use client";

import { useState } from "react";
import Snowfall from "react-snowfall";
import { drawCrystal, drawDot } from "./snow-shapes";

// The pages are white, so the flakes are icy blue: white ones would not show.
const FLAKE_COLOR = "#8fb8dc";

/** Browser only: loaded by snowfall.tsx when it is snowing. */
export default function SnowCanvas() {
  const [images] = useState(() => {
    const crystal = drawCrystal(FLAKE_COLOR);
    return [crystal, crystal, drawDot(FLAKE_COLOR)]; // two crystals for every dot
  });
  const [count] = useState(() => (window.innerWidth < 768 ? 35 : 90));
  // The library draws one canvas pixel per CSS pixel, which is blurry on retina screens. So the canvas is laid
  // out larger and scaled back down, with sizes and speeds multiplied to match.
  const [density] = useState(() => Math.min(2, Math.max(1, window.devicePixelRatio)));
  const scaled = (min: number, max: number): [number, number] => [min * density, max * density];

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <Snowfall
        images={images}
        snowflakeCount={count}
        radius={scaled(12, 26)}
        speed={scaled(0.7, 1.7)}
        wind={scaled(-0.4, 0.6)}
        rotationSpeed={[-0.5, 0.5]}
        opacity={[0.45, 0.95]}
        style={{
          width: `${density * 100}%`,
          height: `${density * 100}%`,
          transform: `scale(${1 / density})`,
          transformOrigin: "top left",
        }}
      />
    </div>
  );
}
