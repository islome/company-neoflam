"use client";

import { useEffect, useRef, useState } from "react";
import { CaretLeft, CaretRight, MagnifyingGlassMinus, MagnifyingGlassPlus, X } from "@phosphor-icons/react";
import { ProductImage } from "@/components/ui/product-image";
import type { GalleryImage } from "@/data/gallery";

export type PreviewLabels = {
  prev: string;
  next: string;
  showImage: string;
  close: string;
  zoomIn: string;
  zoomOut: string;
};

/** How much a click or tap enlarges the photo. */
const ZOOM = 2.5;

/** `sizes` of the product page gallery (HeroGallery): the copy the browser already has when the preview opens. */
export const GALLERY_SIZES = "(min-width: 1280px) 600px, (min-width: 1024px) 540px, 100vw";

/**
 * Full-screen photo preview for the product page. Shows the whole photo as large as the screen allows;
 * a click or tap zooms in where you pointed, and moving the mouse (or dragging a finger) looks around.
 * Arrows, the keyboard (← → Esc) and a swipe change photos. Built on <dialog>, so focus stays inside and
 * Escape closes it.
 */
export function PhotoPreview({
  images,
  name,
  start,
  labels,
  onClose,
}: {
  images: GalleryImage[];
  name: string;
  /** Photo to open on. */
  start: number;
  labels: PreviewLabels;
  /** Called with the photo shown last, so the page gallery can follow. */
  onClose: (index: number) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState(start);
  const [zoomed, setZoomed] = useState(false);
  // Point of the photo kept under the pointer while zoomed, in percent.
  const [origin, setOrigin] = useState({ x: 50, y: 50 });
  const swipe = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  // Full-size copies that have finished loading; until then the gallery-size copy (already cached) shows.
  const [sharp, setSharp] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    d.showModal();
    const overflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = overflow;
    };
  }, []);

  const show = (i: number) => {
    setIndex((i + images.length) % images.length);
    setZoomed(false);
  };

  const pointAt = (e: React.PointerEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setOrigin({
      x: Math.min(100, Math.max(0, ((e.clientX - r.left) / r.width) * 100)),
      y: Math.min(100, Math.max(0, ((e.clientY - r.top) / r.height) * 100)),
    });
  };

  const many = images.length > 1;
  const img = images[index];

  return (
    <dialog
      ref={dialog}
      aria-label={`${name} ${index + 1} / ${images.length}`}
      onClose={() => onClose(index)}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight" && many) show(index + 1);
        if (e.key === "ArrowLeft" && many) show(index - 1);
      }}
      className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none bg-white p-0 text-ink backdrop:bg-white"
    >
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <p className="caption-1 min-w-0 truncate text-ink-soft">
            {name}
            {many && (
              <span aria-live="polite">
                {" "}
                · {index + 1} / {images.length}
              </span>
            )}
          </p>
          <div className="flex shrink-0 items-center gap-2">
            <RoundButton label={zoomed ? labels.zoomOut : labels.zoomIn} onClick={() => setZoomed((z) => !z)}>
              {zoomed ? <MagnifyingGlassMinus className="size-5" /> : <MagnifyingGlassPlus className="size-5" />}
            </RoundButton>
            <RoundButton label={labels.close} onClick={() => dialog.current?.close()} autoFocus>
              <X className="size-5" />
            </RoundButton>
          </div>
        </div>

        {/* Stage: the photo fills it whole; zoomed, it scales around the pointed spot and follows the pointer. */}
        <div
          className={`relative min-h-0 flex-1 overflow-hidden ${zoomed ? "cursor-zoom-out touch-none" : "cursor-zoom-in"}`}
          onPointerDown={(e) => {
            swipe.current = { x: e.clientX, y: e.clientY, moved: false };
            if (zoomed) pointAt(e);
          }}
          onPointerMove={(e) => {
            const s = swipe.current;
            if (s && Math.hypot(e.clientX - s.x, e.clientY - s.y) > 8) s.moved = true;
            // Mouse: look around on hover. Touch: look around while dragging.
            if (zoomed && (e.pointerType === "mouse" || s)) pointAt(e);
          }}
          onPointerUp={(e) => {
            const s = swipe.current;
            swipe.current = null;
            if (!s) return;
            const dx = e.clientX - s.x;
            if (!zoomed && many && Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(e.clientY - s.y)) {
              show(index + (dx < 0 ? 1 : -1));
              return;
            }
            if (!s.moved) {
              pointAt(e);
              setZoomed((z) => !z);
            }
          }}
          onPointerCancel={() => (swipe.current = null)}
        >
          <div
            className="absolute inset-0 transition-transform duration-300 ease-out motion-reduce:transition-none"
            style={{
              transform: zoomed ? `scale(${ZOOM})` : undefined,
              transformOrigin: `${origin.x}% ${origin.y}%`,
            }}
          >
            {/* Same size as the page gallery, so the browser already has it: no blank screen while the big one loads. */}
            <ProductImage
              key={`${img.src}-small`}
              src={img.src}
              alt=""
              fill
              sizes={GALLERY_SIZES}
              draggable={false}
              className="object-contain select-none"
            />
            <ProductImage
              key={img.src}
              src={img.src}
              alt={`${name} ${index + 1}`}
              fill
              preload
              // The largest copy: the photo is shown up to full screen and can be zoomed 2.5×.
              sizes="200vw"
              draggable={false}
              onLoad={() => setSharp((prev) => new Set(prev).add(img.src))}
              className={`object-contain select-none transition-opacity duration-300 ${sharp.has(img.src) ? "opacity-100" : "opacity-0"}`}
            />
          </div>

          {many && (
            <>
              <div className="absolute inset-y-0 left-3 flex items-center sm:left-6">
                <RoundButton label={labels.prev} onClick={() => show(index - 1)} stopPointer>
                  <CaretLeft weight="bold" className="size-5" />
                </RoundButton>
              </div>
              <div className="absolute inset-y-0 right-3 flex items-center sm:right-6">
                <RoundButton label={labels.next} onClick={() => show(index + 1)} stopPointer>
                  <CaretRight weight="bold" className="size-5" />
                </RoundButton>
              </div>
            </>
          )}
        </div>

        {many && (
          <ul className="flex shrink-0 justify-center-safe gap-2 overflow-x-auto px-4 py-3 [scrollbar-width:none] sm:px-6 [&::-webkit-scrollbar]:hidden">
            {images.map((thumb, i) => (
              <li key={thumb.src} className="shrink-0">
                <button
                  type="button"
                  onClick={() => show(i)}
                  aria-label={labels.showImage.replace("{n}", String(i + 1))}
                  aria-current={i === index}
                  className={`relative isolate block size-14 overflow-hidden rounded-md bg-[#ebebeb] transition-opacity duration-300 ${
                    i === index ? "opacity-100" : "opacity-50 hover:opacity-100"
                  }`}
                >
                  <ProductImage src={thumb.src} alt="" fill sizes="56px" className="object-cover mix-blend-multiply" />
                  <span
                    aria-hidden
                    className={`pointer-events-none absolute inset-0 rounded-md border-2 ${i === index ? "border-ink" : "border-transparent"}`}
                  />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </dialog>
  );
}

function RoundButton({
  label,
  onClick,
  children,
  autoFocus,
  stopPointer,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
  autoFocus?: boolean;
  /** Keep the click from also zooming the photo underneath. */
  stopPointer?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      autoFocus={autoFocus}
      onPointerDown={stopPointer ? (e) => e.stopPropagation() : undefined}
      onPointerUp={stopPointer ? (e) => e.stopPropagation() : undefined}
      className="flex size-11 items-center justify-center rounded-full bg-white text-ink shadow-[0_2px_10px_rgba(20,20,20,0.14)] transition-[opacity,transform] duration-300 hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink active:scale-[0.96]"
    >
      {children}
    </button>
  );
}
