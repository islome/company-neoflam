/**
 * Product photos up to MAX_PHOTO_SIDE × MAX_PHOTO_SIDE are uploaded exactly as chosen (no re-encoding).
 * A bigger photo is scaled down in the browser to fit that box, then saved at high quality, so camera photos
 * (6000+ px, 10+ MB) don't have to be shrunk by hand first.
 */
export const MAX_PHOTO_SIDE = 3000;

/** Encoder quality for a photo that had to be scaled down. */
const QUALITY = 0.92;

export type FittedPhoto = { file: File; resized: boolean; width: number; height: number };

export async function fitPhoto(file: File): Promise<FittedPhoto> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    // The browser can't decode it (e.g. AVIF in an older browser): upload as is, the shop decodes it on the server.
    return { file, resized: false, width: 0, height: 0 };
  }

  const { width, height } = bitmap;
  const scale = MAX_PHOTO_SIDE / Math.max(width, height);
  if (scale >= 1) {
    bitmap.close();
    return { file, resized: false, width, height };
  }

  const w = Math.round(width * scale);
  const h = Math.round(height * scale);

  // Halve step by step, then one last step to the exact size: one big jump skips pixels and looks rough.
  let source: CanvasImageSource = bitmap;
  let sw = width;
  let sh = height;
  let canvas = document.createElement("canvas");
  while (sw / 2 >= w) {
    sw = Math.round(sw / 2);
    sh = Math.round(sh / 2);
    canvas = draw(source, sw, sh);
    source = canvas;
  }
  canvas = draw(source, w, h);
  bitmap.close();

  const alpha = mayHaveAlpha(file.type) && hasTransparency(canvas);
  // WebP keeps transparency and is the smallest; a browser that can't write WebP (older Safari) gets JPEG,
  // or PNG for a photo with a transparent background.
  let blob = await encode(canvas, "image/webp");
  if (blob?.type !== "image/webp") blob = await encode(canvas, alpha ? "image/png" : "image/jpeg");
  if (!blob) throw new Error(`${file.name} could not be resized.`);

  const ext = blob.type === "image/webp" ? "webp" : blob.type === "image/png" ? "png" : "jpg";
  const name = `${file.name.replace(/\.[^.]+$/, "")}.${ext}`;
  return { file: new File([blob], name, { type: blob.type }), resized: true, width: w, height: h };
}

function draw(source: CanvasImageSource, w: number, h: number) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext("2d")!;
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = "high";
  g.drawImage(source, 0, 0, w, h);
  return canvas;
}

const mayHaveAlpha = (type: string) => type === "image/png" || type === "image/webp" || type === "image/avif";

function hasTransparency(canvas: HTMLCanvasElement) {
  const data = canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height).data;
  for (let i = 3; i < data.length; i += 4) if (data[i] < 255) return true;
  return false;
}

const encode = (canvas: HTMLCanvasElement, type: string) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, QUALITY));
