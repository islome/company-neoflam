"use client";

import Image from "next/image";
import { useEffect, useState, type Dispatch, type SetStateAction } from "react";
import { ArrowLeft, ArrowRight, ImageSquare, Star, Trash, UploadSimple } from "@phosphor-icons/react";
import { createImageUpload } from "@/app/[lang]/studio/actions";
import { fitPhoto, MAX_PHOTO_SIDE } from "@/lib/studio/fit-photo";
import type { Note } from "./product-form";

export const MAX_PHOTOS = 13;
/** The bucket's limit, checked on what is uploaded (after a big photo is scaled down). */
const MAX_BYTES = 10 * 1024 * 1024;
/** A chosen file can be bigger than that: photos over MAX_PHOTO_SIDE are scaled down before the upload. */
const MAX_INPUT_BYTES = 40 * 1024 * 1024;

/**
 * A product's photos: upload (straight to Supabase Storage), reorder, pick the main one, remove.
 * Used by the product form and the set form.
 */
export function PhotoField({
  photos,
  setPhotos,
  canSave,
  onMessage,
  onUploadingChange,
  legend = "Photos (the first one is the main photo in the shop)",
  extra,
}: {
  photos: string[];
  setPhotos: Dispatch<SetStateAction<string[]>>;
  canSave: boolean;
  onMessage: (note: Note | null) => void;
  /** Number of uploads still running, so the form can wait for them before saving. */
  onUploadingChange?: (count: number) => void;
  legend?: string;
  /** Shown under the help text, e.g. a "use the pieces' photos" button. */
  extra?: React.ReactNode;
}) {
  const [uploading, setUploading] = useState(0);
  useEffect(() => onUploadingChange?.(uploading), [uploading, onUploadingChange]);

  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    onMessage(null);
    const list = [...files].slice(0, MAX_PHOTOS - photos.length);
    setUploading((n) => n + list.length);
    for (const file of list) {
      try {
        if (!file.type.startsWith("image/")) throw new Error(`${file.name} isn't an image.`);
        if (file.size > MAX_INPUT_BYTES) throw new Error(`${file.name} is over 40 MB.`);
        // Up to 3000 × 3000 the photo goes up untouched; a bigger one is scaled down to fit first.
        const fitted = await fitPhoto(file);
        if (fitted.file.size > MAX_BYTES) {
          throw new Error(
            fitted.resized
              ? `${file.name} is still over 10 MB after scaling it down.`
              : `${file.name} is over 10 MB. Save it as JPG or WebP and try again.`,
          );
        }
        const ext = fitted.file.name.split(".").pop() ?? "";
        const slot = await createImageUpload(ext);
        if (!slot.ok) throw new Error(slot.error);
        const body = new FormData();
        body.append("cacheControl", "31536000");
        body.append("", fitted.file);
        const res = await fetch(slot.signedUrl, { method: "PUT", body });
        if (!res.ok) throw new Error(`Upload of ${file.name} failed (${res.status}).`);
        setPhotos((p) => [...p, slot.publicUrl]);
        if (fitted.resized) {
          onMessage({
            tone: "ok",
            text: `${file.name} was larger than ${MAX_PHOTO_SIDE} × ${MAX_PHOTO_SIDE}, so it was scaled down to ${fitted.width} × ${fitted.height}.`,
          });
        }
      } catch (e) {
        onMessage({ tone: "error", text: e instanceof Error ? e.message : "Upload failed." });
      } finally {
        setUploading((n) => n - 1);
      }
    }
  };

  const move = (i: number, to: number) =>
    setPhotos((p) => {
      const next = [...p];
      const [item] = next.splice(i, 1);
      next.splice(to, 0, item);
      return next;
    });

  return (
    <fieldset className="mt-5">
      <legend className="caption-5 text-ink-soft">{legend}</legend>
      <p className="caption-5 mt-1 text-ink-soft">
        Up to {MAX_PHOTO_SIDE} × {MAX_PHOTO_SIDE} px a photo is uploaded exactly as it is; a bigger one is scaled down to
        fit.
      </p>
      {extra}
      <ul className="mt-2 grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-5">
        {photos.map((src, i) => (
          <li key={src} className="group relative">
            <div className="relative aspect-square overflow-hidden rounded-lg bg-mist">
              <Image src={src} alt={`Photo ${i + 1}`} fill unoptimized className="object-cover" />
              {i === 0 && (
                <span className="caption-5 absolute top-1.5 left-1.5 inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-ink">
                  <Star weight="fill" className="size-3 text-brand" /> Main
                </span>
              )}
            </div>
            <div className="mt-1 flex justify-between">
              <IconButton label="Move left" disabled={i === 0} onClick={() => move(i, i - 1)}>
                <ArrowLeft className="size-3.5" />
              </IconButton>
              <IconButton label="Make main photo" disabled={i === 0} onClick={() => move(i, 0)}>
                <Star className="size-3.5" />
              </IconButton>
              <IconButton label="Remove photo" onClick={() => setPhotos((p) => p.filter((_, j) => j !== i))}>
                <Trash className="size-3.5" />
              </IconButton>
              <IconButton label="Move right" disabled={i === photos.length - 1} onClick={() => move(i, i + 1)}>
                <ArrowRight className="size-3.5" />
              </IconButton>
            </div>
          </li>
        ))}
        {photos.length < MAX_PHOTOS && (
          <li>
            <label className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-ink/30 p-2 text-center hover:bg-mist/60">
              {uploading ? (
                <ImageSquare className="size-5 animate-pulse text-ink" />
              ) : (
                <UploadSimple weight="bold" className="size-5 text-ink" />
              )}
              <span className="caption-5 text-ink">{uploading ? `Uploading ${uploading}…` : "Add photos"}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                multiple
                disabled={!canSave}
                className="sr-only"
                onChange={(e) => {
                  upload(e.target.files);
                  e.target.value = "";
                }}
              />
            </label>
          </li>
        )}
      </ul>
    </fieldset>
  );
}

export function IconButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className="rounded-full p-1.5 text-ink-soft hover:bg-mist hover:text-ink disabled:opacity-25"
    >
      {children}
    </button>
  );
}
