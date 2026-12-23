"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { AnimatePresence, motion, useMotionValueEvent, useReducedMotion, useScroll } from "motion/react";
import { ArrowDown, ArrowRight } from "@phosphor-icons/react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/uz";
import { quietMoment } from "@/lib/quiet-moment";
import type { Anchors, LayersScene, PartId } from "./layers-scene";

const EASE = [0.22, 1, 0.36, 1] as const;

/** Top to bottom, the order the camera passes the parts. */
const STEPS: PartId[] = ["knob", "lid", "coating", "body", "base"];
/** Scroll progress where each step starts; the pot finishes opening just before the first. */
const STEP_AT = [0.3, 0.43, 0.56, 0.69, 0.82];
const OUTRO_AT = 0.94;
/** Pose used when the scene is drawn still (reduced motion): fully open, facing the viewer. */
const STILL_PROGRESS = 0.34;
/** Desktop scroll stage: the pot sits right of centre so its callout fits beside it. */
const WIDE_FRAME = { centerX: 0.54, span: 0.5 };
const WIDE_QUERY = "(min-width: 768px)";
/** Callout card width (px) and the gap its leader line bends in before reaching it. */
const CALLOUT_W = 264;
const ELBOW = 28;
/** Time (ms) the rest of the page gets before the 3D scene starts loading. */
const LOAD_AFTER = 2500;

type Props = { t: Dictionary["layers"]; lang: Locale };

/**
 * "What's inside": a Neoflam pot that comes apart into its layers as the reader scrolls (three.js).
 * The stage is sticky inside a tall track; scroll progress drives the scene and picks the step text.
 * Reduced motion or no WebGL: a still exploded view (or none) and all four layers listed.
 */
export function Layers({ t, lang }: Props) {
  const reduce = useReducedMotion();
  // null on the server and during hydration, then whether this browser can draw WebGL.
  const webgl = useSyncExternalStore(noop, canUseWebGL, () => null);
  const still = !!reduce || webgl === false;

  const section = useRef<HTMLElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const markers = useRef<Partial<Record<PartId, HTMLSpanElement | null>>>({});
  const callout = useRef<HTMLDivElement>(null);
  const leader = useRef<SVGPathElement>(null);
  const scene = useRef<LayersScene | null>(null);
  const [step, setStep] = useState(-1); // -1 intro, 0..4 parts, 5 outro
  const stepRef = useRef(-1);
  const progress = useRef(0);

  const { scrollYProgress } = useScroll({ target: track, offset: ["start start", "end end"] });

  const stepFor = (p: number) => (p >= OUTRO_AT ? STEPS.length : STEP_AT.findLastIndex((at) => p >= at));
  const partFor = (s: number) => (s >= 0 && s < STEPS.length ? STEPS[s] : null);

  useMotionValueEvent(scrollYProgress, "change", (p) => {
    if (still) return;
    progress.current = p;
    const s = stepFor(p);
    stepRef.current = s;
    setStep(s);
    scene.current?.setProgress(p, partFor(s));
  });

  // Markers follow the parts on screen. Written straight to the DOM: this runs on every drawn frame.
  function placeMarkers(a: Anchors) {
    const open = still || progress.current >= STEP_AT[0] - 0.04;
    const active = partFor(stepRef.current);
    for (const id of STEPS) {
      const el = markers.current[id];
      if (!el) continue;
      const { x, y, visible } = a[id];
      el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
      el.style.opacity = open && visible ? "1" : "0";
      el.dataset.active = String(!still && id === active);
    }
    placeCallout(a, open ? active : null);
  }

  // Desktop: the active part's card sits at the stage's right edge, level with its marker, and a
  // line runs from the marker out to it (with a bend when the card is held inside the stage).
  function placeCallout(a: Anchors, active: PartId | null) {
    const card = callout.current;
    const path = leader.current;
    const stage = canvas.current;
    if (!card || !path || !stage) return;
    const show = !!active && a[active].visible;
    card.style.opacity = path.style.opacity = show ? "1" : "0";
    if (!active || !show) return;
    const { x, y } = a[active];
    const half = card.offsetHeight / 2;
    const cy = Math.min(Math.max(y, half + 16), stage.clientHeight - half - 16);
    const left = stage.clientWidth - CALLOUT_W;
    card.style.transform = `translate(${left}px, ${cy - half}px)`;
    path.setAttribute("d", `M${x + 14} ${y} L${left - ELBOW} ${y} L${left - 8} ${cy}`);
  }

  // Loading three.js and building the scene each freeze the page for a moment, so both wait until the visitor is not
  // scrolling, starting a few seconds after the page opened. When the section comes close first, they wait no longer.
  useEffect(() => {
    if (webgl !== true || !section.current) return;
    let cancelled = false;
    const close = new AbortController();
    const near = new IntersectionObserver(([entry]) => entry.isIntersecting && close.abort(), { rootMargin: "50% 0px" });
    near.observe(section.current);

    const build = async () => {
      await quietMoment(close.signal);
      if (cancelled) return;
      const { createLayersScene } = await import("./layers-scene");
      await quietMoment(close.signal);
      if (cancelled || !canvas.current) return;
      scene.current = createLayersScene(canvas.current, placeMarkers);
      applyFrame();
      const p = still ? STILL_PROGRESS : progress.current;
      scene.current.setProgress(p, still ? null : partFor(stepFor(p)));
    };
    // The hero and its photos go first.
    const start = () => {
      clearTimeout(timer);
      close.signal.removeEventListener("abort", start);
      void build();
    };
    const timer = setTimeout(start, LOAD_AFTER);
    close.signal.addEventListener("abort", start);

    // Wide screens give the pot the whole stage, shifted right to leave room for its callout.
    const wide = window.matchMedia(WIDE_QUERY);
    function applyFrame() {
      if (!still && wide.matches) scene.current?.setFrame(WIDE_FRAME.centerX, WIDE_FRAME.span);
      else scene.current?.setFrame(0.5, 1);
    }
    wide.addEventListener("change", applyFrame);
    return () => {
      cancelled = true;
      wide.removeEventListener("change", applyFrame);
      clearTimeout(timer);
      close.signal.removeEventListener("abort", start);
      close.abort(); // lets a waiting build finish, which then sees `cancelled`
      near.disconnect();
      scene.current?.dispose();
      scene.current = null;
    };
    // The scene is built once per mount; `still` only changes the starting pose.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [webgl]);

  const current = partFor(step);

  return (
    <section ref={section} id="layers" aria-labelledby="layers-title" className="relative bg-night text-white">
      {/* Every layer for screen readers; the animated card below repeats one of them visually. */}
      <ol className="sr-only">
        {STEPS.map((id) => (
          <li key={id}>
            {t.steps[id].name}. {t.steps[id].body}
          </li>
        ))}
      </ol>

      <div ref={track} className={still ? "" : "h-[540svh]"}>
        <div className={still ? "py-24" : "sticky top-0 h-svh overflow-hidden"}>
          <div
            className={`relative mx-auto grid h-full max-w-6xl px-4 sm:px-6 ${
              still ? "gap-12 md:grid-cols-2 md:items-center" : "md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]"
            }`}
          >
            {/* Copy */}
            <div
              className={`relative z-10 flex flex-col ${
                still ? "" : "justify-end pb-10 md:justify-center md:pb-0"
              }`}
            >
              {/* Phones: the title makes room for the step text while a layer is shown. */}
              <div className={!still && current ? "max-md:hidden" : ""}>
                <p className="caption-3 text-brand">{t.eyebrow}</p>
                <h2 id="layers-title" className="heading-4 md:heading-3 mt-4 max-w-[480px] text-white">
                  {t.title}
                </h2>
              </div>

              {still ? (
                <ol className="mt-10 flex flex-col gap-6">
                  {STEPS.map((id, i) => (
                    <li key={id} className="flex gap-4 border-t border-white/10 pt-6">
                      <span className="caption-3 text-white/50 tabular-nums">{String(i + 1).padStart(2, "0")}</span>
                      <span>
                        <span className="title-2 block text-white">{t.steps[id].name}</span>
                        <span className="body-3 mt-1 block text-white/70">{t.steps[id].body}</span>
                      </span>
                    </li>
                  ))}
                </ol>
              ) : (
                <div aria-hidden className="mt-6 min-h-[128px] md:mt-12 md:min-h-[176px]">
                  <AnimatePresence mode="wait" initial={false}>
                    {current ? (
                      <motion.div
                        key={current}
                        className="md:hidden"
                        initial={{ opacity: 0, y: 16 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -12 }}
                        transition={{ duration: 0.45, ease: EASE }}
                      >
                        <p className="caption-3 text-white/50 tabular-nums">
                          {t.stepOf.replace("{n}", String(step + 1)).replace("{total}", String(STEPS.length))}
                        </p>
                        <p className="title-1 mt-3 text-white">{t.steps[current].name}</p>
                        <p className="body-3 mt-2 max-w-[420px] text-white/70">{t.steps[current].body}</p>
                      </motion.div>
                    ) : step === STEPS.length ? (
                      <motion.div
                        key="outro"
                        initial={{ opacity: 0, y: 16 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -12 }}
                        transition={{ duration: 0.45, ease: EASE }}
                      >
                        <p className="body-3 max-w-[420px] text-white/70">{t.outro}</p>
                      </motion.div>
                    ) : (
                      <motion.p
                        key="hint"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.45, ease: EASE }}
                        className="caption-1 inline-flex items-center gap-2 text-white/60"
                      >
                        <ArrowDown weight="bold" className="size-4 motion-safe:animate-bounce" />
                        {t.hint}
                      </motion.p>
                    )}
                  </AnimatePresence>
                </div>
              )}

              {!still && (
                <div aria-hidden className="mt-6 flex gap-1.5">
                  {STEPS.map((id, i) => (
                    <span
                      key={id}
                      className={`h-1 flex-1 rounded-full transition-colors duration-500 md:max-w-12 ${
                        step >= i ? "bg-brand" : "bg-white/15"
                      }`}
                    />
                  ))}
                </div>
              )}

              <Link
                href={`/${lang}/products?type=pots`}
                tabIndex={still || step === STEPS.length ? undefined : -1}
                aria-hidden={still || step === STEPS.length ? undefined : true}
                className={`button-md group mt-8 inline-flex w-fit items-center gap-2 rounded-full bg-white px-6 py-3 text-ink transition-[background-color,transform,opacity] duration-300 hover:bg-white/90 active:scale-[0.98] ${
                  still || step === STEPS.length ? "" : "pointer-events-none opacity-0"
                }`}
              >
                {t.cta}
                <ArrowRight weight="bold" className="size-4 transition-transform duration-500 group-hover:translate-x-1" />
              </Link>
            </div>

            {/* Stage: on phones it fills the upper part of the screen behind the copy. */}
            {webgl !== false && (
              <div
                aria-hidden
                className={
                  still
                    ? "relative h-[420px] md:h-[520px]"
                    : "absolute inset-x-0 top-0 h-[56%] [mask-image:linear-gradient(to_bottom,#000_78%,transparent)] md:inset-0 md:h-full md:[mask-image:none]"
                }
              >
                <div
                  className={`pointer-events-none absolute rounded-full bg-[radial-gradient(closest-side,rgba(199,23,33,0.18),transparent)] ${
                    still ? "inset-[10%]" : "inset-[10%] md:inset-y-[8%] md:right-[22%] md:left-[34%]"
                  }`}
                />
                <canvas ref={canvas} className="relative size-full" />
                {!still && (
                  <>
                    <svg className="pointer-events-none absolute inset-0 size-full overflow-visible max-md:hidden">
                      <path
                        ref={leader}
                        style={{ opacity: 0 }}
                        fill="none"
                        className="stroke-brand transition-opacity duration-300"
                        strokeWidth={1.5}
                      />
                    </svg>
                    <div
                      ref={callout}
                      style={{ opacity: 0, width: CALLOUT_W }}
                      className="pointer-events-none absolute top-0 left-0 rounded-2xl border border-white/10 bg-white/[0.06] p-5 backdrop-blur-md transition-opacity duration-300 max-md:hidden"
                    >
                      <AnimatePresence mode="wait" initial={false}>
                        {current && (
                          <motion.div
                            key={current}
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -6 }}
                            transition={{ duration: 0.35, ease: EASE }}
                          >
                            <p className="caption-3 text-white/50 tabular-nums">
                              {t.stepOf.replace("{n}", String(step + 1)).replace("{total}", String(STEPS.length))}
                            </p>
                            <p className="title-2 mt-2 text-white">{t.steps[current].name}</p>
                            <p className="body-3 mt-1.5 text-white/70">{t.steps[current].body}</p>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </>
                )}
                {STEPS.map((id, i) => (
                  <span
                    key={id}
                    ref={(el) => {
                      markers.current[id] = el;
                    }}
                    data-active="false"
                    style={{ opacity: 0 }}
                    className="caption-3 pointer-events-none absolute top-0 left-0 flex size-7 items-center justify-center rounded-full border border-white/40 bg-night/60 text-white/80 tabular-nums backdrop-blur-sm transition-[opacity,background-color,border-color,color] duration-300 data-[active=true]:border-brand data-[active=true]:bg-brand data-[active=true]:text-white"
                  >
                    {i + 1}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

const noop = () => () => {};

let webglSupport: boolean | undefined;
/** True when the browser can make a WebGL context (old phones and some in-app browsers can't). Checked once. */
function canUseWebGL() {
  if (webglSupport === undefined) {
    try {
      const c = document.createElement("canvas");
      webglSupport = !!(c.getContext("webgl2") || c.getContext("webgl"));
    } catch {
      webglSupport = false;
    }
  }
  return webglSupport;
}
