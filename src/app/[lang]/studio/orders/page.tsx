import type { Metadata } from "next";
import { OrdersScreen } from "@/components/studio/orders-screen";

export const metadata: Metadata = { title: "Orders · Studio · Neoflam", robots: { index: false, follow: false } };

/** Staff tool: orders customers placed on the site that aren't paid yet. Paid ones move to the Archive. */
export default function OrdersPage({ params }: PageProps<"/[lang]/studio/orders">) {
  return <OrdersScreen params={params} view="orders" />;
}
