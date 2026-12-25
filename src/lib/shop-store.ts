"use client";

import { useSyncExternalStore } from "react";
import { syncShop } from "@/lib/shop-sync";
import { lidSlug } from "@/lib/catalog/lid";

/**
 * Guest bag and favourites. This browser's localStorage is the source of truth; a copy goes to Supabase
 * (neoflam_bag_items / neoflam_favorites) under an anonymous device id a moment after each change.
 */

export type BagItem = {
  /** slug plus variant index (and colour), so two sizes or colours of one collection are separate lines. */
  id: string;
  /** The product's slug, or "lid:<slug>" for the lid sold with it. */
  slug: string;
  variant: number | null;
  /** Colour chosen on the product page, when the product comes in several. */
  color?: string;
  qty: number;
};

/** Display details for the "added to bag" popup, captured at the moment of adding. */
export type AddedInfo = {
  name: string;
  image: string;
  subtitle: string;
  at: number;
};

type State = { bag: BagItem[]; favorites: string[]; pickup: string | null; lastAdded: AddedInfo | null };

const KEY = "neoflam-shop-v1";
const DEVICE_KEY = "neoflam-device-v1";
const MAX_QTY = 10;
const empty: State = { bag: [], favorites: [], pickup: null, lastAdded: null };

let state: State = empty;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<State>;
      state = {
        bag: Array.isArray(parsed.bag) ? parsed.bag : [],
        favorites: Array.isArray(parsed.favorites) ? parsed.favorites : [],
        pickup: typeof parsed.pickup === "string" ? parsed.pickup : null,
        lastAdded: null,
      };
    }
  } catch {
    // Private mode or blocked storage: start empty, keep working in memory.
  }
}

/** Random id for this browser, so its saved bag and favourites can be found again and tied to an order. */
export function deviceId(): string | null {
  if (typeof window === "undefined") return null;
  try {
    let id = window.localStorage.getItem(DEVICE_KEY);
    if (!id) {
      id = crypto.randomUUID();
      window.localStorage.setItem(DEVICE_KEY, id);
    }
    return id;
  } catch {
    return null;
  }
}

let syncTimer: ReturnType<typeof setTimeout> | undefined;

/** Send the bag and favourites to the database, batching quick changes (e.g. tapping + several times). */
function scheduleSync() {
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => {
    const id = deviceId();
    if (!id) return;
    const bag = state.bag.map(({ slug, variant, color, qty }) => ({ slug, variant, color, qty }));
    syncShop(id, bag, state.favorites).catch(() => {
      // Offline or server error: the next change sends everything again.
    });
  }, 800);
}

let syncedOnce = false;

function commit(next: State) {
  state = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ bag: next.bag, favorites: next.favorites, pickup: next.pickup }));
  } catch {
    // Ignore write failures; state still lives in memory for this visit.
  }
  listeners.forEach((l) => l());
  scheduleSync();
}

function subscribe(listener: () => void) {
  load();
  // Bags saved before the database existed (or while offline) get sent once per visit.
  if (!syncedOnce) {
    syncedOnce = true;
    if (state.bag.length || state.favorites.length) scheduleSync();
  }
  listeners.add(listener);
  // Keep other tabs in sync.
  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEY) return;
    loaded = false;
    load();
    listeners.forEach((l) => l());
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

const getSnapshot = () => {
  load();
  return state;
};
/** null on the server and during hydration, so pages can show a skeleton instead of a false "empty". */
const getServerSnapshot = () => null;

export const itemId = (slug: string, variant: number | null, color?: string) =>
  `${slug}:${variant ?? "-"}${color ? `:${color}` : ""}`;

function withOneMore(bag: BagItem[], slug: string, variant: number | null, color?: string): BagItem[] {
  const id = itemId(slug, variant, color);
  return bag.some((i) => i.id === id)
    ? bag.map((i) => (i.id === id ? { ...i, qty: Math.min(MAX_QTY, i.qty + 1) } : i))
    : [...bag, { id, slug, variant, ...(color ? { color } : {}), qty: 1 }];
}

export const shop = {
  /** withLid: the customer also wants the product's lid, which is a line of its own with its own price. */
  add(slug: string, variant: number | null, info: Omit<AddedInfo, "at">, color?: string, withLid = false) {
    let bag = withOneMore(state.bag, slug, variant, color);
    if (withLid) bag = withOneMore(bag, lidSlug(slug), null);
    commit({ ...state, bag, lastAdded: { ...info, at: Date.now() } });
  },
  setQty(id: string, qty: number) {
    const bag =
      qty <= 0
        ? state.bag.filter((i) => i.id !== id)
        : state.bag.map((i) => (i.id === id ? { ...i, qty: Math.min(MAX_QTY, qty) } : i));
    commit({ ...state, bag });
  },
  remove(id: string) {
    commit({ ...state, bag: state.bag.filter((i) => i.id !== id) });
  },
  toggleFavorite(slug: string) {
    const favorites = state.favorites.includes(slug)
      ? state.favorites.filter((s) => s !== slug)
      : [...state.favorites, slug];
    commit({ ...state, favorites });
  },
  /** Store chosen for free pickup at checkout. */
  setPickup(storeId: string | null) {
    commit({ ...state, pickup: storeId });
  },
  /** Empty the bag after an order is placed. Favourites and the pickup store stay. */
  clearBag() {
    commit({ ...state, bag: [], lastAdded: null });
  },
  dismissAdded() {
    commit({ ...state, lastAdded: null });
  },
};

export function useShop() {
  const s = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  return {
    ready: s !== null,
    bag: s?.bag ?? [],
    favorites: s?.favorites ?? [],
    lastAdded: s?.lastAdded ?? null,
    pickup: s?.pickup ?? null,
    bagCount: (s?.bag ?? []).reduce((n, i) => n + i.qty, 0),
  };
}

export const MAX_BAG_QTY = MAX_QTY;
