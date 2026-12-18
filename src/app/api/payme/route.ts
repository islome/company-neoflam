import { after } from "next/server";
import { handlePaymeRequest } from "@/lib/payme";
import { notifyPaymentChange } from "@/lib/telegram";

/**
 * Payme's Merchant API endpoint. Enter https://<site>/api/payme as the endpoint URL in the
 * Payme Business cabinet. See src/lib/payme.ts for what each call does.
 */
export async function POST(request: Request) {
  const { body, changes } = await handlePaymeRequest(request);
  // Tell staff in Telegram once Payme has its answer (Payme waits for us; Telegram can wait for Payme).
  if (changes.length > 0) after(() => Promise.all(changes.map((c) => notifyPaymentChange(c.number, c.from, c.to))));
  return Response.json(body);
}

/** Payme only POSTs; anything else gets Payme's "not POST" error. */
export async function GET(request: Request) {
  return Response.json((await handlePaymeRequest(request)).body);
}
