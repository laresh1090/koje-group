"use client";
/* eslint-disable @next/next/no-img-element -- product photos will come from the API's /storage */

import Link from "@/components/layout/siteLink";
import { CHECKOUT_HREF, SHOP_HREF, naira, productHref } from "@/data/essentials";
import { useCatalogue } from "./catalogue";
import { ShopError, ShopLoading } from "./essentialsState";
import { cart, useCart } from "./cart";
import EssentialsCard from "./essentialsCard";
import S from "./essentials.module.css";

/** The cart page: lines with quantity controls, and the order summary. */
export default function CartView() {
  const { rows, count, subtotal, maxFor, loading, error, retry } = useCart();
  const products = useCatalogue().data?.products ?? [];

  if (error) return <ShopError message={error} retry={retry} />;
  if (loading) return <ShopLoading label="Loading your cart…" />;

  if (!rows.length) {
    return (
      <>
        <div className={S.emptyCart}>
          <span className={S.emptyIcon} aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
              <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" /><path d="M3 6h18" /><path d="M16 10a4 4 0 0 1-8 0" />
            </svg>
          </span>
          <h2>Your cart is empty</h2>
          <p>Find something you love. New pieces for men and women are waiting.</p>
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
          {products.filter((p) => p.bestSeller)
            .slice(0, 4)
            .map((p) => (
              <EssentialsCard key={p.slug} product={p} />
            ))}
        </div>
      </>
    );
  }

  return (
    <div className={S.cartLayout}>
      <div>
        <div className={S.cartHead}>
          <h2>
            Your Cart <span>({count} {count === 1 ? "item" : "items"})</span>
          </h2>
          <button type="button" className={S.linkBtn} onClick={() => cart.clear()}>
            Clear cart
          </button>
        </div>

        <ul className={S.lines}>
          {rows.map((r) => {
            const max = maxFor(r);
            return (
              <li key={r.key} className={S.line}>
                <Link href={productHref(r.slug)} className={S.lineImg}>
                  <img src={r.product.images[0]} alt={r.product.name} />
                </Link>
                <div className={S.lineInfo}>
                  <Link href={productHref(r.slug)} className={S.lineName}>
                    {r.product.name}
                  </Link>
                  <span className={S.lineMeta}>
                    Size {r.size} · {r.color}
                  </span>
                  <span className={S.lineUnit}>{naira(r.product.price)} each</span>
                  {r.qty >= max && <span className={S.lowStockText}>Max available: {max}</span>}
                </div>
                <div className={S.qty}>
                  <button type="button" aria-label="Less" onClick={() => cart.setQty(r.key, r.qty - 1)}>
                    −
                  </button>
                  <span>{r.qty}</span>
                  <button type="button" aria-label="More" disabled={r.qty >= max} onClick={() => cart.setQty(r.key, r.qty + 1)}>
                    +
                  </button>
                </div>
                <div className={S.lineTotal}>{naira(r.lineTotal)}</div>
                <button type="button" className={S.remove} aria-label={`Remove ${r.product.name}`} onClick={() => cart.remove(r.key)}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                    <path d="M18 6 6 18" /><path d="m6 6 12 12" />
                  </svg>
                </button>
              </li>
            );
          })}
        </ul>

        <Link href={SHOP_HREF} className={S.backLink}>
          ← Continue shopping
        </Link>
      </div>

      <aside className={S.summary}>
        <h3>Order Summary</h3>
        <dl>
          <div>
            <dt>Subtotal</dt>
            <dd>{naira(subtotal)}</dd>
          </div>
          <div>
            <dt>Delivery</dt>
            <dd className={S.muted}>Chosen at checkout</dd>
          </div>
          <div className={S.totalRow}>
            <dt>
              Total so far <small className={S.muted}>(VAT included)</small>
            </dt>
            <dd>{naira(subtotal)}</dd>
          </div>
        </dl>
        <Link href={CHECKOUT_HREF} className={`ul-btn ${S.fullBtn}`}>
          <i className="flaticon-fast-forward-double-right-arrows-symbol" /> Checkout
        </Link>
        <p className={S.secure}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect width="18" height="11" x="3" y="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" />
          </svg>
          Secure payment with Paystack
        </p>
      </aside>
    </div>
  );
}
