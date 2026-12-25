import type { NextRequest } from "next/server";
import sharp from "sharp";
import { DEVICE_SIZES, IMAGE_SIZES, QUALITIES } from "@/config/images";

/**
 * Resizes a photo to WebP: /api/image?url=<photo>&w=<width>&q=<quality>. See src/lib/image-loader.ts for why.
 * Each result is kept by the CDN and the browser, so a photo is resized about once per width.
 * If resizing fails, the visitor is sent to the original photo rather than getting an error.
 */

const WIDTHS = [...IMAGE_SIZES, ...DEVICE_SIZES];
const YEAR = 60 * 60 * 24 * 365;
const MAX_BYTES = 20 * 1024 * 1024;

const SUPABASE = process.env.NEXT_PUBLIC_SUPABASE_URL;
/** Only our own photos: anything else would make this an open image proxy. */
const REMOTE = [
  "https://neoflam.com/en/img/",
  "https://neoflam.com/upload/",
  ...(SUPABASE ? [`${SUPABASE}/storage/v1/object/public/`] : []),
];
const LOCAL = ["/images/", "/_next/static/", "/payment-icons/"];

function photoUrl(src: string | null, origin: string) {
  if (!src) return null;
  try {
    // Checked after parsing, so "/images/../api/…" can't slip through.
    const url = new URL(src, origin);
    if (src.startsWith("/")) {
      return url.origin === origin && LOCAL.some((p) => url.pathname.startsWith(p)) ? url : null;
    }
    return REMOTE.some((p) => url.href.startsWith(p)) ? url : null;
  } catch {
    return null;
  }
}

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const src = searchParams.get("url");
  const width = Number(searchParams.get("w"));
  const quality = Number(searchParams.get("q"));
  const url = photoUrl(src, origin);
  if (!src || !url || !WIDTHS.includes(width) || !QUALITIES.includes(quality)) {
    return new Response("Bad image request", { status: 400 });
  }

  try {
    const res = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(15_000) });
    if (res.status === 404 || res.status === 400) return new Response("Photo not found", { status: 404 });
    if (!res.ok) throw new Error(`photo answered ${res.status}`);
    if (Number(res.headers.get("content-length")) > MAX_BYTES) throw new Error("photo is too large");
    const original = Buffer.from(await res.arrayBuffer());

    let body = await sharp(original)
      .autoOrient()
      .resize({ width, withoutEnlargement: true })
      .webp({ quality })
      .toBuffer();
    // A small WebP can grow when it is encoded again.
    if (res.headers.get("content-type") === "image/webp" && original.length <= body.length) body = original;

    // Uploads and built files get a new name when they change; files in public/images can change under the same name.
    const maxAge = src.startsWith("/") && !src.startsWith("/_next/") ? 60 * 60 * 24 : YEAR;
    return new Response(new Uint8Array(body), {
      headers: {
        "Content-Type": "image/webp",
        "Cache-Control": `public, max-age=${maxAge}, s-maxage=${YEAR}${maxAge === YEAR ? ", immutable" : ""}`,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (e) {
    console.error("[image] sending the original instead:", url.pathname, e instanceof Error ? e.message : e);
    return new Response(null, {
      status: 307,
      headers: { Location: src.startsWith("/") ? src : url.href, "Cache-Control": "public, max-age=60" },
    });
  }
}
