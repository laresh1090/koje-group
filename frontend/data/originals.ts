/**
 * Koje Originals — shared helpers.
 *
 * The catalogue (collections, outfits, fabrics), the measurement list and the
 * guide video all come from the API now; see utils/api.ts (`originals`) and
 * components/guest/originals/useOriginals.ts. What remains here is copy and
 * small helpers that do not belong in the database.
 */

import {
  imageUrl,
  type OriginalsGender,
  type OriginalsMeasurementField,
  type OriginalsOutfit,
} from "@/utils/api";

export const ORIGINALS_BASE = "/koje-originals";

export const MEASURING_TIPS = [
  "Use a soft tailor's tape, not a metal one.",
  "Wear light, fitted clothing, or measure over underwear.",
  "Stand straight and relaxed. Don't hold your breath.",
  "Keep the tape level and snug, but not tight.",
  "Ask someone to help for shoulder, back and length measurements.",
  "Measure twice. If the numbers differ, use the larger one.",
];

/** Uniforms for organisations (schools, companies, hotels, hospitals, churches). */
export const UNIFORMS_HREF = `${ORIGINALS_BASE}/uniforms`;
/** Bulk production: brands and retailers having their designs made, and group orders. */
export const PRODUCTION_HREF = `${ORIGINALS_BASE}/bulk-production`;
/** Bulk production request for a design from the collection ("Ordering for a group?"). */
export const bulkHref = (outfit?: string) =>
  outfit ? `${PRODUCTION_HREF}?outfit=${encodeURIComponent(outfit)}#request` : PRODUCTION_HREF;

export const outfitHref = (slug: string) => `${ORIGINALS_BASE}/outfits/${slug}`;

/** Orders always start from one outfit, so the order page lives under it. */
export function orderHref(slug: string, fabricId?: number) {
  return `${outfitHref(slug)}/order${fabricId ? `?fabric=${fabricId}` : ""}`;
}

export const collectionHref = (slug?: string) =>
  `${ORIGINALS_BASE}/collections${slug ? `?collection=${slug}` : ""}`;

/** Lowest fabric price — the "Starting from" figure. */
export const fromPrice = (o: OriginalsOutfit) => (o.fabrics.length ? Math.min(...o.fabrics.map((f) => f.price)) : 0);

export const naira = (n: number) => `₦${Math.round(n).toLocaleString("en-NG")}`;

/** First photo, ready to put in an <img src>. */
export const coverImage = (o: OriginalsOutfit) => imageUrl(o.images[0] ?? null);

export const genderLabel: Record<OriginalsGender, string> = {
  men: "Men",
  women: "Women",
  unisex: "Unisex",
};

/** The measurements an outfit of this gender needs. */
export const fieldsFor = (fields: OriginalsMeasurementField[], gender: OriginalsGender) =>
  fields.filter((f) => f.applies_to.includes(gender));
