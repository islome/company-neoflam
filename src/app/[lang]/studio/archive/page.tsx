import type { Metadata } from "next";
import { OrdersScreen } from "@/components/studio/orders-screen";

export const metadata: Metadata = { title: "Archive · Studio · Neoflam", robots: { index: false, follow: false } };

/** Staff tool: paid orders. Each can still be opened and changed; marking one unpaid moves it back to Orders. */
export default function ArchivePage({ params }: PageProps<"/[lang]/studio/archive">) {
  return <OrdersScreen params={params} view="archive" />;
}
