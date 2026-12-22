const MIN_GAP = 12; // ms: 120 Hz screens draw every second frame, snow does not need more
const SLOW_GAP = 40; // ms per frame on average that counts as slow (under 25 per second; some devices cap at 30, which is fine)
const CHECK = 2000; // ms watched before deciding that the device is struggling

/**
 * The animation loop shared by all the snow. `draw` gets the seconds since the last drawing and returns false when
 * it is finished. `onSlow` is called each time the page has been running slowly for a while, so the snow can do less:
 * scrolling always matters more than snow.
 */
export function createSnowLoop(draw: (dt: number) => boolean | void, onSlow: () => void) {
  let frame = 0;
  let last = 0; // last drawing
  let previous = 0; // last screen frame, drawn or not
  let frames = 0;
  let watched = 0;

  const tick = (now: number) => {
    frame = requestAnimationFrame(tick);
    const gap = now - previous;
    previous = now;
    // Long gaps are a hidden tab or one heavy moment, not a slow device.
    if (gap < 250) {
      frames++;
      watched += gap;
    }
    if (watched >= CHECK) {
      const struggling = watched / frames > SLOW_GAP;
      frames = watched = 0;
      if (struggling) onSlow();
      if (!frame) return; // onSlow paused the loop
    }
    if (now - last < MIN_GAP) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (draw(dt) === false) pause();
  };

  const pause = () => {
    cancelAnimationFrame(frame);
    frame = 0;
  };

  return {
    play() {
      if (frame) return;
      last = previous = performance.now();
      frames = watched = 0;
      frame = requestAnimationFrame(tick);
    },
    pause,
  };
}
