"use client";

import { useEffect, useRef } from "react";

/**
 * The empty-box Lottie animation (public/animations/EmptyBox.json) for empty bag and favourites pages.
 * lottie-web touches `document`, so it loads only in the browser. With reduced motion
 * the box is shown still, on its last frame.
 */
export function EmptyBox({ className }: { className?: string }) {
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    let anim: { destroy: () => void } | undefined;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    Promise.all([
      import("lottie-web/build/player/lottie_light").then((m) => m.default),
      fetch("/animations/EmptyBox.json").then((r) => r.json()),
    ])
      .then(([lottie, animationData]) => {
        if (!alive || !box.current) return;
        const a = lottie.loadAnimation({
          container: box.current,
          renderer: "svg",
          loop: !still,
          autoplay: !still,
          animationData,
        });
        if (still) a.goToAndStop(a.totalFrames - 1, true);
        anim = a;
      })
      .catch(() => {});

    return () => {
      alive = false;
      anim?.destroy();
    };
  }, []);

  return (
    <div
      ref={box}
      aria-hidden
      className={`shrink-0 overflow-hidden [&>svg]:block [&>svg]:size-full ${className ?? ""}`}
    />
  );
}
