import { createHmac, timingSafeEqual } from "node:crypto";
import { revalidateTag } from "next/cache";

/**
 * Refreshes the cached product catalog and running offers after scripts/import-products.mjs writes to Supabase.
 *
 * The caller proves it holds SUPABASE_SERVICE_ROLE_KEY without sending it: it signs the current time
 * (x-signature = HMAC-SHA256(key, x-timestamp)), and the signature is accepted for five minutes.
 */
export async function POST(request: Request) {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const timestamp = request.headers.get("x-timestamp") ?? "";
  const signature = request.headers.get("x-signature") ?? "";
  const age = Math.abs(Date.now() - Number(timestamp));

  if (!key || !/^\d{13}$/.test(timestamp) || !(age < 5 * 60_000)) {
    return Response.json({ ok: false }, { status: 401 });
  }

  const expected = createHmac("sha256", key).update(timestamp).digest();
  const given = Buffer.from(signature, "hex");
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
    return Response.json({ ok: false }, { status: 401 });
  }

  // Drop the old list outright, so the next visit already shows what the import saved.
  revalidateTag("products", { expire: 0 });
  revalidateTag("offers", { expire: 0 });
  return Response.json({ ok: true });
}
