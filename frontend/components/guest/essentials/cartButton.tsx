"use client";

import { useCart, cartDrawer } from "./cart";
import CartDrawer from "./cartDrawer";
import S from "./essentials.module.css";

/** Round bag icon with the item count, shown in the header inside Koje Essentials. Opens the slide-out bag. */
export default function CartButton() {
  const { count } = useCart();
  return (
    <>
      <button
        type="button"
        onClick={cartDrawer.open}
        className={S.cartBtn}
        aria-label={`Open bag, ${count} item${count === 1 ? "" : "s"}`}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" /><path d="M3 6h18" /><path d="M16 10a4 4 0 0 1-8 0" />
        </svg>
        {count > 0 && <span className={S.cartCount}>{count > 99 ? "99+" : count}</span>}
      </button>
      <CartDrawer />
    </>
  );
}
