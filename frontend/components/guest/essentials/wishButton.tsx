"use client";

import { useWishlistSlugs, wishlist } from "./wishlist";
import S from "./essentials.module.css";

/** Heart toggle that saves or removes one product from the wish list. */
export default function WishButton({ slug, name, className = "" }: { slug: string; name: string; className?: string }) {
  const saved = useWishlistSlugs().includes(slug);
  return (
    <button
      type="button"
      className={`${S.wishBtn} ${saved ? S.wishOn : ""} ${className}`}
      onClick={() => wishlist.toggle(slug)}
      aria-pressed={saved}
      aria-label={saved ? `Remove ${name} from wish list` : `Save ${name} to wish list`}
      title={saved ? "Remove from wish list" : "Save to wish list"}
    >
      <svg viewBox="0 0 24 24" fill={saved ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8Z" />
      </svg>
    </button>
  );
}
