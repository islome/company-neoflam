import { after } from "next/server";
import { handleClickRequest, sendClickReceipt } from "@/lib/click";
import { notifyPaymentChange } from "@/lib/telegram";

/**
 * Click's SHOP API endpoint. Enter https://<site>/api/click as both the Prepare and the Complete URL
 * in the Click merchant cabinet. See src/lib/click.ts for what each call does.
 */
export async function POST(request: Request) {
  const { body, changes, receiptFor } = await handleClickRequest(request);
  // After Click has its answer: tell staff in Telegram and send the fiscal receipt.
  if (changes.length > 0 || receiptFor !== null) {
    after(() =>
      Promise.all([
        ...changes.map((c) => notifyPaymentChange(c.number, c.from, c.to)),
        ...(receiptFor !== null ? [sendClickReceipt(receiptFor)] : []),
      ]),
    );
  }
  return Response.json(body);
}
