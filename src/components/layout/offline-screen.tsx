"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowClockwise, CheckCircle } from "@phosphor-icons/react";
import type { Dictionary } from "@/i18n/dictionaries/uz";

const EASE = [0.22, 1, 0.36, 1] as const;

/* navigator.onLine as a React store: the browser fires `online` / `offline` on window. */
function subscribe(onChange: () => void) {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}
const getOnline = () => navigator.onLine;
const getServerOnline = () => true; // the server render always assumes a connection

/** Asks the site itself for a tiny file, bypassing every cache: true only if the network really answers. */
async function ping() {
  try {
    const res = await fetch(`/icon.svg?ping=${Date.now()}`, { method: "HEAD", cache: "no-store" });
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * Covers the page with an animated "No connection" screen while the browser is offline, keeps checking in the
 * background, and says "Connection restored" for a moment once it is back.
 */
export function OfflineScreen({ t }: { t: Dictionary["offline"] }) {
  const browserOnline = useSyncExternalStore(subscribe, getOnline, getServerOnline);
  const reduce = useReducedMotion();
  const [checking, setChecking] = useState(false);
  const [restored, setRestored] = useState(false);
  // Our own ping got through although the browser still says offline (it can be slow to notice).
  const [reached, setReached] = useState(false);
  const offline = !browserOnline && !reached;
  const restoredTimer = useRef(0);

  function showRestored() {
    setRestored(true);
    window.clearTimeout(restoredTimer.current);
    restoredTimer.current = window.setTimeout(() => setRestored(false), 2600);
  }

  // "Restored" only follows an outage seen on this page, never a plain page load.
  useEffect(() => {
    const onOffline = () => {
      setReached(false);
      setRestored(false);
      window.clearTimeout(restoredTimer.current);
    };
    const onOnline = () => showRestored();
    window.addEventListener("offline", onOffline);
    window.addEventListener("online", onOnline);
    return () => {
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", onOnline);
      window.clearTimeout(restoredTimer.current);
    };
  }, []);

  function recovered() {
    setReached(true);
    showRestored();
  }

  // While offline, look again every 5 seconds: some networks come back without the browser noticing.
  useEffect(() => {
    if (!offline) return;
    const id = window.setInterval(async () => {
      if (!(await ping())) return;
      setReached(true);
      setRestored(true);
      window.clearTimeout(restoredTimer.current);
      restoredTimer.current = window.setTimeout(() => setRestored(false), 2600);
    }, 5000);
    return () => window.clearInterval(id);
  }, [offline]);

  // No scrolling the page underneath while the screen is up.
  useEffect(() => {
    if (!offline) return;
    const { overflow } = document.documentElement.style;
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = overflow;
    };
  }, [offline]);

  async function retry() {
    setChecking(true);
    const [ok] = await Promise.all([
      ping(),
      // Let the spinner turn at least once, so the tap visibly did something.
      new Promise((r) => window.setTimeout(r, 900)),
    ]);
    setChecking(false);
    if (ok) recovered();
  }

  return (
    <>
      <AnimatePresence>
        {offline && (
          <motion.div
            key="offline"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="offline-title"
            aria-describedby="offline-body"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4, ease: EASE }}
            className="fixed inset-0 z-90 flex items-center justify-center bg-cream/80 px-6 backdrop-blur-xl"
          >
            <motion.div
              initial={reduce ? { opacity: 0 } : { opacity: 0, y: 24, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.98 }}
              transition={{ duration: 0.6, ease: EASE }}
              className="flex w-full max-w-sm flex-col items-center rounded-4xl bg-white px-8 pt-10 pb-8 text-center shadow-[0_32px_80px_rgba(20,20,20,0.14)]"
            >
              <SignalLost reduce={!!reduce} />

              <h2 id="offline-title" className="heading-5 mt-8 text-ink">
                {t.title}
              </h2>
              <p id="offline-body" className="body-6 mt-2 text-ink-soft">
                {t.body}
              </p>

              <p className="caption-4 mt-6 flex items-center gap-2 text-steel" aria-live="polite">
                <LoadingDots reduce={!!reduce} />
                {t.waiting}
              </p>

              <button
                type="button"
                onClick={retry}
                disabled={checking}
                className="button-sm mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-ink px-5 py-3.5 text-white transition-[background-color,transform] duration-300 hover:bg-night active:scale-[0.98] disabled:cursor-wait disabled:opacity-80"
              >
                <ArrowClockwise
                  weight="bold"
                  className={`size-4 ${checking && !reduce ? "animate-spin" : ""}`}
                />
                {checking ? t.checking : t.retry}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* "Back online" pill */}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 z-90 flex justify-center px-4">
        <AnimatePresence>
          {!offline && restored && (
            <motion.p
              key="restored"
              role="status"
              initial={reduce ? { opacity: 0 } : { opacity: 0, y: 20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: reduce ? 0 : 10 }}
              transition={{ duration: 0.5, ease: EASE }}
              className="title-4 flex items-center gap-2 rounded-full bg-ink py-3 pr-5 pl-4 text-white shadow-[0_16px_40px_rgba(20,20,20,0.25)]"
            >
              <CheckCircle weight="fill" className="size-5 text-[#3ddc84]" />
              {t.restored}
            </motion.p>
          )}
        </AnimatePresence>
      </div>
    </>
  );
}

/**
 * Wi‑Fi mark that keeps "searching": the arcs light up one after another from the dot outwards, radar rings
 * spread behind it, and a red slash is drawn across once.
 */
function SignalLost({ reduce }: { reduce: boolean }) {
  // Arcs from the inside out; each one lights up a little after the previous.
  const arcs = ["M35 47a7 7 0 0 1 10 0", "M27.5 39.5a17.6 17.6 0 0 1 25 0", "M20 32a28.3 28.3 0 0 1 40 0"];

  return (
    <div className="relative flex size-36 items-center justify-center" aria-hidden>
      {/* radar rings */}
      {!reduce &&
        [0, 1, 2].map((i) => (
          <motion.span
            key={i}
            className="absolute inset-0 rounded-full border border-brand/30"
            initial={{ scale: 0.45, opacity: 0 }}
            animate={{ scale: 1, opacity: [0, 0.9, 0] }}
            transition={{ duration: 2.4, repeat: Infinity, delay: i * 0.8, ease: "easeOut" }}
          />
        ))}

      <motion.div
        className="relative flex size-24 items-center justify-center rounded-full bg-brand/8"
        animate={reduce ? undefined : { scale: [1, 1.05, 1] }}
        transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
      >
        <svg viewBox="0 0 80 80" className="size-16" fill="none" strokeLinecap="round">
          {arcs.map((d, i) => (
            <motion.path
              key={d}
              d={d}
              strokeWidth={5}
              className="stroke-ink"
              initial={{ opacity: 0.15 }}
              animate={reduce ? { opacity: 0.25 } : { opacity: [0.15, 1, 1, 0.15] }}
              transition={{
                duration: 1.8,
                times: [0, 0.2, 0.55, 0.8],
                repeat: Infinity,
                repeatDelay: 0.4,
                delay: i * 0.22,
                ease: "easeInOut",
              }}
            />
          ))}
          <circle cx="40" cy="55" r="4" className="fill-ink" />

          {/* slash: drawn once, then breathes */}
          <motion.path
            d="M18 18 62 62"
            strokeWidth={5}
            className="stroke-brand"
            initial={{ pathLength: reduce ? 1 : 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.6, delay: 0.35, ease: EASE }}
          />        </svg>
      </motion.div>
    </div>
  );
}

function LoadingDots({ reduce }: { reduce: boolean }) {
  return (
    <span className="flex items-center gap-1" aria-hidden>
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className="size-1.5 rounded-full bg-brand"
          animate={reduce ? { opacity: 0.6 } : { y: [0, -4, 0], opacity: [0.35, 1, 0.35] }}
          transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.15, ease: "easeInOut" }}
        />
      ))}
    </span>
  );
}
