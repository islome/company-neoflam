import Link from "next/link";
import { Package, Receipt } from "@phosphor-icons/react/dist/ssr";

/** Switches between the Studio's two areas. `newOrders` shows how many orders still wait for staff. */
export function StudioNav({ lang, active, newOrders }: { lang: string; active: "products" | "orders"; newOrders: number }) {
  const tab = (on: boolean) =>
    `caption-1 inline-flex items-center gap-2 rounded-full px-4 py-2 transition-colors duration-200 ${
      on ? "bg-ink text-white" : "text-ink hover:bg-mist"
    }`;
  return (
    <nav aria-label="Studio" className="inline-flex rounded-full border border-line bg-white p-1">
      <Link href={`/${lang}/studio`} className={tab(active === "products")} aria-current={active === "products" ? "page" : undefined}>
        <Package weight="bold" className="size-4" /> Products
      </Link>
      <Link href={`/${lang}/studio/orders`} className={tab(active === "orders")} aria-current={active === "orders" ? "page" : undefined}>
        <Receipt weight="bold" className="size-4" /> Orders
        {newOrders > 0 && (
          <span className="caption-3 min-w-5 rounded-full bg-brand px-1.5 text-center leading-5 text-white tabular-nums">
            {newOrders}
            <span className="sr-only"> new</span>
          </span>
        )}
      </Link>
    </nav>
  );
}
