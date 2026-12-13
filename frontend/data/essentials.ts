import type { EssentialsOrderStatus } from "@/utils/api";

/**
 * Koje Essentials: the ready-to-wear shop (buy now, pay online).
 *
 * Products, categories, delivery zones and pickup points come from the API
 * (managed in admin) through components/guest/essentials/catalogue.ts. This
 * file keeps the shapes the pages use, the links, and the sample orders that
 * My Account shows until orders are built (plan phase 4).
 */

export const ESSENTIALS_BASE = "/koje-essentials";
export const SHOP_HREF = `${ESSENTIALS_BASE}/shop`;
export const CART_HREF = `${ESSENTIALS_BASE}/cart`;
export const WISHLIST_HREF = `${ESSENTIALS_BASE}/wishlist`;
export const CHECKOUT_HREF = `${ESSENTIALS_BASE}/checkout`;
export const ORDER_DONE_HREF = `${ESSENTIALS_BASE}/order-complete`;
export const CONTACT_HREF_ESS = `${ESSENTIALS_BASE}/contact`;
export const ABOUT_HREF = `${ESSENTIALS_BASE}/about`;
export const ACCOUNT_HREF = `${ESSENTIALS_BASE}/account`;

export type Gender = "men" | "women";

export type ProductColor = { name: string; hex: string };
export type ProductSize = { label: string; stock: number };

export type ProductVariant = { id: number; color: string | null; size: string; stock: number };

export type Product = {
  id: number;
  slug: string;
  name: string;
  gender: Gender;
  category: string;
  price: number;
  /** Original price when on sale. */
  compareAt?: number;
  images: string[];
  colors: ProductColor[];
  /** Every size, summed across colours. */
  sizes: ProductSize[];
  /** Stock per colour × size (what checkout will buy). */
  variants: ProductVariant[];
  isNew?: boolean;
  bestSeller?: boolean;
  summary: string;
  details: string[];
};

export type DeliveryZone = { id: string; name: string; areas: string; fee: number; eta: string };
export type PickupPoint = { id: string; name: string; address: string; hours: string; fee: number };

export const genderLabel: Record<Gender, string> = { men: "Men", women: "Women" };

export const SIZES = ["XS", "S", "M", "L", "XL", "XXL"];

export const naira = (n: number) => `₦${Math.round(n).toLocaleString("en-NG")}`;
export const productHref = (slug: string) => `${ESSENTIALS_BASE}/products/${slug}`;
export const shopHref = (q?: { gender?: Gender; category?: string; sort?: string }) => {
  const p = new URLSearchParams();
  if (q?.gender) p.set("gender", q.gender);
  if (q?.category) p.set("category", q.category);
  if (q?.sort) p.set("sort", q.sort);
  const s = p.toString();
  return s ? `${SHOP_HREF}?${s}` : SHOP_HREF;
};
export const inStock = (p: Product) => p.sizes.some((s) => s.stock > 0);
export const discountPct = (p: Product) =>
  p.compareAt && p.compareAt > p.price ? Math.round((1 - p.price / p.compareAt) * 100) : 0;

/* ---------- Order progress (My Account, tracking) ---------- */
export const ORDER_STEPS: Record<"delivery" | "pickup", { id: EssentialsOrderStatus; label: string }[]> = {
  delivery: [
    { id: "paid", label: "Paid" },
    { id: "packed", label: "Packed" },
    { id: "shipped", label: "On its way" },
    { id: "delivered", label: "Delivered" },
  ],
  pickup: [
    { id: "paid", label: "Paid" },
    { id: "packed", label: "Packed" },
    { id: "ready", label: "Ready to collect" },
    { id: "collected", label: "Collected" },
  ],
};
