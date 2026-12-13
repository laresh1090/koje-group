"use client";

import { useEffect, useSyncExternalStore } from "react";
import { ApiError, essentials, imageUrl, type EssentialsCatalogue, type EssentialsProduct } from "@/utils/api";
import type { DeliveryZone, Gender, PickupPoint, Product } from "@/data/essentials";

/**
 * The Essentials catalogue (products, categories, delivery zones, pickup
 * points), loaded once from the API and shared by every page and the cart.
 *
 * Small and rarely changing, so one request per page load: moving between the
 * shop, a product and the cart never refetches. A failed load is not kept, so
 * "Try again" really retries. Same approach as the Originals shop.
 */

export type Catalogue = {
  products: Product[];
  categories: Record<Gender, string[]>;
  zones: DeliveryZone[];
  pickups: PickupPoint[];
};

type State =
  | { status: "idle" | "loading"; data: null; error: null }
  | { status: "ready"; data: Catalogue; error: null }
  | { status: "error"; data: null; error: string };

let state: State = { status: "idle", data: null, error: null };
const listeners = new Set<() => void>();
const set = (s: State) => {
  state = s;
  listeners.forEach((l) => l());
};

/** API product → the shape the shop components were designed with. */
const toProduct = (p: EssentialsProduct): Product => ({
  id: p.id,
  slug: p.slug,
  name: p.name,
  gender: p.gender,
  category: p.category ?? "",
  price: p.price,
  compareAt: p.compare_at_price ?? undefined,
  images: p.images.map((src) => imageUrl(src)),
  colors: p.colors.map((c) => ({ name: c.name, hex: c.hex })),
  sizes: p.sizes,
  variants: p.variants.map((v) => ({ id: v.id, color: v.color, size: v.size, stock: v.stock })),
  isNew: p.is_new,
  bestSeller: p.is_best_seller,
  summary: p.summary ?? "",
  details: p.details,
});

const toCatalogue = (c: EssentialsCatalogue): Catalogue => ({
  products: c.products.map(toProduct),
  categories: {
    men: c.categories.filter((x) => x.gender === "men").map((x) => x.name),
    women: c.categories.filter((x) => x.gender === "women").map((x) => x.name),
  },
  zones: c.delivery_zones.map((z) => ({ id: String(z.id), name: z.name, areas: z.areas ?? "", fee: z.fee, eta: z.eta ?? "" })),
  pickups: c.pickup_points.map((p) => ({ id: String(p.id), name: p.name, address: p.address, hours: p.hours ?? "", fee: p.fee })),
});

function load() {
  if (state.status === "loading" || state.status === "ready") return;
  set({ status: "loading", data: null, error: null });
  essentials
    .catalogue()
    .then((c) => set({ status: "ready", data: toCatalogue(c), error: null }))
    .catch((err: unknown) =>
      set({
        status: "error",
        data: null,
        error:
          err instanceof ApiError && err.status === 0
            ? err.message
            : "We could not load the shop right now. Please try again.",
      }),
    );
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

const SERVER: State = { status: "idle", data: null, error: null };

/** The shared catalogue. Starts the load on first use. */
export function useCatalogue() {
  const s = useSyncExternalStore(subscribe, () => state, () => SERVER);
  useEffect(load, []);
  return {
    data: s.data,
    loading: s.status === "idle" || s.status === "loading",
    error: s.error,
    retry: () => {
      if (state.status === "error") set({ status: "idle", data: null, error: null });
      load();
    },
  };
}

/** One product from the loaded catalogue (undefined until it has loaded, or if hidden/removed). */
export const productFromCatalogue = (slug: string): Product | undefined =>
  state.data?.products.find((p) => p.slug === slug);
