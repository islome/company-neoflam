"use client";

import { useEffect, useState } from "react";
import { deviceId } from "@/lib/shop-store";
import { getMyOrders, type MyAccount } from "@/app/[lang]/account/actions";

const EMPTY: MyAccount = { name: null, since: null, orders: [] };

// One request per page load, shared by the profile and orders tabs (switching tabs doesn't refetch).
let request: Promise<MyAccount> | null = null;

/** This device's name and orders from the database; null while loading. */
export function useMyAccount(): MyAccount | null {
  const [account, setAccount] = useState<MyAccount | null>(null);
  useEffect(() => {
    let live = true;
    // No id (blocked storage) comes back as an empty account from the server.
    request ??= getMyOrders(deviceId() ?? "").catch(() => {
      request = null;
      return EMPTY;
    });
    request.then((a) => live && setAccount(a));
    return () => {
      live = false;
    };
  }, []);
  return account;
}

const UZ_MONTHS = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"];
const RU_MONTHS_OF = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];

/** "14-dekabr, 2026" / "14 декабря 2026" / "14 December 2026". Browsers have no Uzbek month names, so uz is built here. */
export function dayLabel(iso: string, lang: string) {
  const d = new Date(iso);
  if (lang === "uz") return `${d.getDate()}-${UZ_MONTHS[d.getMonth()]}, ${d.getFullYear()}`;
  if (lang === "ru") return `${d.getDate()} ${RU_MONTHS_OF[d.getMonth()]} ${d.getFullYear()}`;
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" }).format(d);
}

/** Month and year, shaped to fit the "customer since" line: "2026-yil dekabr", "декабря 2026", "December 2026". */
export function monthLabel(iso: string, lang: string) {
  const d = new Date(iso);
  if (lang === "uz") return `${d.getFullYear()}-yil ${UZ_MONTHS[d.getMonth()]}`;
  if (lang === "ru") return `${RU_MONTHS_OF[d.getMonth()]} ${d.getFullYear()}`;
  return new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric" }).format(d);
}
