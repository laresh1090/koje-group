"use client";

import Link from "@/components/layout/siteLink";
import { WISHLIST_HREF } from "@/data/essentials";
import { useWishlistSlugs } from "./wishlist";
import S from "./essentials.module.css";

/** Round heart in the header inside Koje Essentials, with the saved count. Goes to the wish list page. */
export default function WishlistButton() {
  const count = useWishlistSlugs().length;
  return (
    <Link
      href={WISHLIST_HREF}
      className={`${S.cartBtn} ${S.wishHeader}`}
      aria-label={`Wish list, ${count} item${count === 1 ? "" : "s"}`}
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8Z" />
      </svg>
      {count > 0 && <span className={S.cartCount}>{count > 99 ? "99+" : count}</span>}
    </Link>
  );
}
