"use client";

import Link from "@/components/layout/siteLink";
import { SHOP_HREF } from "@/data/essentials";
import { ShopError, ShopLoading } from "./essentialsState";
import { useCatalogue } from "./catalogue";
import { useWishlist, wishlist } from "./wishlist";
import EssentialsCard from "./essentialsCard";
import S from "./essentials.module.css";

/** The wish list page: saved products as normal cards (heart to remove, Add to Cart to buy). */
export default function WishlistView() {
  const { products, count, loading, error, retry } = useWishlist();
  const all = useCatalogue().data?.products ?? [];

  if (error) return <ShopError message={error} retry={retry} />;
  if (loading) return <ShopLoading label="Loading your wish list…" />;

  if (!products.length) {
    return (
      <>
        <div className={S.emptyCart}>
          <span className={S.emptyIcon} aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8Z" />
            </svg>
          </span>
          <h2>Your wish list is empty</h2>
          <p>Tap the heart on any product to save it here for later.</p>
          <Link href={SHOP_HREF} className="ul-btn">
            <i className="flaticon-fast-forward-double-right-arrows-symbol" /> Start Shopping
          </Link>
        </div>

        <div className="ul-section-heading align-items-center mt-5">
          <div className="left">
            <span className="ul-section-sub-title">Popular Right Now</span>
            <h2 className="ul-section-title">Best Sellers</h2>
          </div>
        </div>
        <div className={S.grid4}>
          {all
            .filter((p) => p.bestSeller)
            .slice(0, 4)
            .map((p) => (
              <EssentialsCard key={p.slug} product={p} />
            ))}
        </div>
      </>
    );
  }

  return (
    <>
      <div className={`${S.cartHead} ${S.wishHead}`}>
        <h2>
          Your Wish List <span>({count} {count === 1 ? "item" : "items"})</span>
        </h2>
        <button type="button" className={S.linkBtn} onClick={() => wishlist.clear()}>
          Clear wish list
        </button>
      </div>
      <div className={S.grid4}>
        {products.map((p) => (
          <EssentialsCard key={p.slug} product={p} />
        ))}
      </div>
    </>
  );
}
