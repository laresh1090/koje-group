"use client";

import { useSyncExternalStore } from "react";
import type { Product } from "@/data/essentials";
import { useCatalogue } from "./catalogue";

/**
 * The Essentials wish list: saved product slugs in localStorage, shared by the
 * product cards, the product page, the header heart and the wish list page,
 * the same way the cart is. No account needed.
 */
const KEY = "koje_essentials_wishlist";
const EMPTY: string[] = [];
const listeners = new Set<() => void>();
let cache: { raw: string | null; slugs: string[] } = { raw: null, slugs: EMPTY };

function read(): string[] {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    return cache.slugs;
  }
  if (raw === cache.raw) return cache.slugs;
  let slugs: string[] = EMPTY;
  try {
    const parsed = raw ? JSON.parse(raw) : [];
    if (Array.isArray(parsed)) slugs = parsed.filter((s) => typeof s === "string");
  } catch {
    /* corrupt value: start empty */
  }
  cache = { raw, slugs };
  return slugs;
}

function write(slugs: string[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(slugs));
  } catch {
    /* storage blocked: the list still works for this page view */
    cache = { raw: JSON.stringify(slugs), slugs };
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

export const wishlist = {
  toggle(slug: string) {
    const slugs = read();
    write(slugs.includes(slug) ? slugs.filter((s) => s !== slug) : [slug, ...slugs]);
  },
  remove(slug: string) {
    write(read().filter((s) => s !== slug));
  },
  clear() {
    write([]);
  },
};

/** Saved slugs only: cheap, for the heart buttons. */
export function useWishlistSlugs() {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

/** Saved products joined to the catalogue; ones no longer sold are left out. */
export function useWishlist() {
  const slugs = useWishlistSlugs();
  const { data, loading, error, retry } = useCatalogue();
  const products = slugs
    .map((s) => data?.products.find((p) => p.slug === s))
    .filter((p): p is Product => !!p);
  return { products, count: data ? products.length : slugs.length, loading: loading && !error, error, retry };
}
