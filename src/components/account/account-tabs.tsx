"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/uz";

const TABS = [
  { key: "profile", path: "" },
  { key: "orders", path: "/orders" },
  { key: "favorites", path: "/favorites" },
  { key: "settings", path: "/settings" },
] as const;

/** Profile section tabs: each is its own page, so they can be linked to and the back button works. */
export function AccountTabs({ lang, t }: { lang: Locale; t: Dictionary["account"]["tabs"] }) {
  const pathname = usePathname().replace(/\/$/, "");
  const base = `/${lang}/account`;

  return (
    <nav aria-label={t.profile} className="mt-2 border-b border-line">
      <ul className="mx-auto flex max-w-6xl justify-start gap-6 overflow-x-auto px-4 [scrollbar-width:none] sm:justify-center sm:gap-10 sm:px-6 [&::-webkit-scrollbar]:hidden">
        {TABS.map(({ key, path }) => {
          const href = base + path;
          const current = pathname === href;
          return (
            <li key={key} className="shrink-0">
              <Link
                href={href}
                aria-current={current ? "page" : undefined}
                className="title-3 relative block py-4 text-ink-soft transition-colors duration-300 hover:text-ink aria-[current]:text-ink"
              >
                {t[key]}
                <span
                  aria-hidden
                  className={`absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-ink transition-opacity duration-300 ${
                    current ? "opacity-100" : "opacity-0"
                  }`}
                />
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
