const STILL = 350; // ms without scrolling or touching that counts as quiet
const ACTIONS = ["scroll", "wheel", "touchmove", "pointerdown", "keydown"];

/**
 * Resolves when the visitor has not scrolled or touched anything for a moment and the browser has time: the place for
 * heavy work that would otherwise freeze the page mid-scroll. Resolves at once when `hurry` is aborted, because then
 * the work can't wait any longer.
 */
export function quietMoment(hurry: AbortSignal) {
  return new Promise<void>((resolve) => {
    let timer: ReturnType<typeof setTimeout>;
    let idle = 0;
    const cancelIdle = () => idle && window.cancelIdleCallback?.(idle);
    const finish = () => {
      clearTimeout(timer);
      cancelIdle();
      ACTIONS.forEach((name) => window.removeEventListener(name, wait));
      hurry.removeEventListener("abort", finish);
      resolve();
    };
    const wait = () => {
      clearTimeout(timer);
      cancelIdle();
      timer = setTimeout(() => {
        if ("requestIdleCallback" in window) idle = requestIdleCallback(finish);
        else finish(); // Safari
      }, STILL);
    };
    if (hurry.aborted) return resolve();
    ACTIONS.forEach((name) => window.addEventListener(name, wait, { passive: true }));
    hurry.addEventListener("abort", finish);
    wait();
  });
}
