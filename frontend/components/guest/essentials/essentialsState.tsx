"use client";

import Link from "@/components/layout/siteLink";
import { OriginalsError, OriginalsLoading } from "@/components/guest/originals/originalsState";
import { SHOP_HREF } from "@/data/essentials";
import O from "@/components/guest/originals/originals.module.css";

/** Loading, error and not-found states: the same ones the Originals shop uses. */
export { OriginalsLoading as ShopLoading, OriginalsError as ShopError };

export function ProductNotFound() {
  return (
    <div className={O.state}>
      <i className="bi bi-search" style={{ fontSize: 28, color: "var(--ul-primary)" }} />
      <b>We couldn&apos;t find that product.</b>
      <span>It may have sold out for good or been renamed.</span>
      <Link href={SHOP_HREF} className="ul-btn">
        <i className="flaticon-fast-forward-double-right-arrows-symbol" /> Back to the shop
      </Link>
    </div>
  );
}
