"use client";
/* eslint-disable @next/next/no-img-element -- product photos will come from the API's /storage */

import { useEffect, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import Link from "@/components/layout/siteLink";
import { CART_HREF, CHECKOUT_HREF, SHOP_HREF, naira, productHref } from "@/data/essentials";
import { cart, cartDrawer, useCart, useCartDrawer } from "./cart";
import { ShopLoading } from "./essentialsState";
import S from "./essentials.module.css";

/** Slide-out bag from the right: opens on "add to cart" and from the header bag icon. */
export default function CartDrawer() {
  const open = useCartDrawer();
  const pathname = usePathname();
  const { rows, count, subtotal, maxFor, loading } = useCart();
  // render into <body> so it sits above the header and floating buttons
  const isClient = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  // close when the page changes
  useEffect(() => {
    cartDrawer.close();
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && cartDrawer.close();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!isClient) return null;

  return createPortal(
    <>
      <button
        type="button"
        className={`${S.drawerScrim} ${open ? S.drawerScrimOn : ""}`}
        aria-label="Close cart"
        tabIndex={open ? 0 : -1}
        onClick={cartDrawer.close}
      />
      <aside className={`${S.drawer} ${open ? S.drawerOn : ""}`} aria-label="Your bag" aria-hidden={!open} inert={!open}>
        <div className={S.drawerHead}>
          <h3>
            Your Bag <span>({count})</span>
          </h3>
          <button type="button" className={S.drawerX} onClick={cartDrawer.close} aria-label="Close">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        {rows.length ? (
          <>
            <ul className={S.drawerLines}>
              {rows.map((r) => (
                <li key={r.key}>
                  <Link href={productHref(r.slug)} className={S.drawerImg}>
                    <img src={r.product.images[0]} alt="" />
                  </Link>
                  <div className={S.drawerInfo}>
                    <Link href={productHref(r.slug)}>{r.product.name}</Link>
                    <small>
                      Size {r.size} · {r.color}
                    </small>
                    <div className={S.drawerRow}>
                      <div className={S.qty}>
                        <button type="button" onClick={() => cart.setQty(r.key, r.qty - 1)} aria-label="Less">
                          −
                        </button>
                        <span>{r.qty}</span>
                        <button
                          type="button"
                          onClick={() => cart.setQty(r.key, r.qty + 1)}
                          disabled={r.qty >= maxFor(r)}
                          aria-label="More"
                        >
                          +
                        </button>
                      </div>
                      <b>{naira(r.lineTotal)}</b>
                    </div>
                  </div>
                  <button type="button" className={S.drawerRemove} onClick={() => cart.remove(r.key)}>
                    Remove
                  </button>
                </li>
              ))}
            </ul>
            <div className={S.drawerFoot}>
              <div className={S.drawerTotal}>
                <span>Subtotal</span>
                <b>{naira(subtotal)}</b>
              </div>
              <small>Delivery or pickup is chosen at checkout.</small>
              <Link href={CHECKOUT_HREF} className={`ul-btn ${S.fullBtn}`}>
                <i className="flaticon-fast-forward-double-right-arrows-symbol" /> Checkout
              </Link>
              <Link href={CART_HREF} className={S.drawerView}>
                View full cart
              </Link>
            </div>
          </>
        ) : loading && count > 0 ? (
          <ShopLoading label="Loading your bag…" />
        ) : (
          <div className={S.drawerEmpty}>
            <p>Your bag is empty.</p>
            <Link href={SHOP_HREF} className="ul-btn">
              <i className="flaticon-fast-forward-double-right-arrows-symbol" /> Start Shopping
            </Link>
          </div>
        )}
      </aside>
    </>,
    document.body,
  );
}
