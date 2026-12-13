"use client";

import { useSyncExternalStore } from "react";
import type { Product } from "@/data/essentials";
import { productFromCatalogue, useCatalogue } from "./catalogue";

/**
 * The Essentials cart, kept in localStorage so it survives reloads and is
 * shared by every component (header badge, product page, cart, checkout)
 * without a provider. One line per product + size + colour.
 */
export type CartLine = { slug: string; size: string; color: string; qty: number };
export type CartRow = CartLine & { key: string; product: Product; lineTotal: number };

const KEY = "koje_essentials_cart";
const EMPTY: CartLine[] = [];
const listeners = new Set<() => void>();
let cache: { raw: string | null; lines: CartLine[] } = { raw: null, lines: EMPTY };

function read(): CartLine[] {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    return cache.lines;
  }
  if (raw === cache.raw) return cache.lines;
  let lines: CartLine[] = EMPTY;
  try {
    const parsed = raw ? JSON.parse(raw) : [];
    if (Array.isArray(parsed)) lines = parsed.filter((l) => l && typeof l.slug === "string" && l.qty > 0);
  } catch {
    /* corrupt value: start empty */
  }
  cache = { raw, lines };
  return lines;
}

function write(lines: CartLine[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(lines));
  } catch {
    /* storage blocked: the cart still works for this page view */
    cache = { raw: JSON.stringify(lines), lines };
  }
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => e.key === KEY && cb();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

const lineKey = (l: Pick<CartLine, "slug" | "size" | "color">) => `${l.slug}|${l.size}|${l.color}`;

/** How many of this colour + size can be in the cart (0 if unknown or sold out). */
export function stockFor(product: Product | undefined, size: string, color: string): number {
  if (!product) return 0;
  const v = product.variants.find((x) => x.size === size && (x.color ?? "") === color);
  return v ? v.stock : (product.sizes.find((s) => s.label === size)?.stock ?? 0);
}

const maxFor = (l: Pick<CartLine, "slug" | "size" | "color">) => stockFor(productFromCatalogue(l.slug), l.size, l.color);

export const cart = {
  add(line: CartLine) {
    const lines = [...read()];
    const i = lines.findIndex((l) => lineKey(l) === lineKey(line));
    const max = maxFor(line);
    if (i >= 0) lines[i] = { ...lines[i], qty: Math.min(lines[i].qty + line.qty, max) };
    else lines.push({ ...line, qty: Math.min(line.qty, max) });
    write(lines);
  },
  setQty(key: string, qty: number) {
    write(
      read()
        .map((l) => (lineKey(l) === key ? { ...l, qty: Math.max(0, Math.min(qty, maxFor(l))) } : l))
        .filter((l) => l.qty > 0),
    );
  },
  remove(key: string) {
    write(read().filter((l) => lineKey(l) !== key));
  },
  clear() {
    write([]);
  },
};

/**
 * Cart lines joined to their products, plus totals. `loading` is true until the
 * catalogue has arrived; lines for products that are no longer sold are left out.
 */
export function useCart() {
  const lines = useSyncExternalStore(subscribe, read, () => EMPTY);
  const { data, loading, error, retry } = useCatalogue();
  const rows: CartRow[] = [];
  for (const l of lines) {
    const product = data?.products.find((p) => p.slug === l.slug);
    if (product) rows.push({ ...l, key: lineKey(l), product, lineTotal: product.price * l.qty });
  }
  const count = rows.reduce((n, r) => n + r.qty, 0);
  const subtotal = rows.reduce((n, r) => n + r.lineTotal, 0);
  // Before the catalogue loads, the badge still shows what is saved.
  const saved = lines.reduce((n, l) => n + l.qty, 0);
  return { rows, count: data ? count : saved, subtotal, maxFor, loading: loading && !error, error, retry };
}

/* ---------- slide-out cart drawer (open/closed state shared app-wide) ---------- */
let drawerOpen = false;
const drawerListeners = new Set<() => void>();
const setDrawer = (v: boolean) => {
  drawerOpen = v;
  drawerListeners.forEach((l) => l());
};
export const cartDrawer = { open: () => setDrawer(true), close: () => setDrawer(false) };
export function useCartDrawer() {
  return useSyncExternalStore(
    (cb) => {
      drawerListeners.add(cb);
      return () => drawerListeners.delete(cb);
    },
    () => drawerOpen,
    () => false,
  );
}
