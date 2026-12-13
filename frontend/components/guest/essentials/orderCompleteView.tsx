"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "@/components/layout/siteLink";
import { CHECKOUT_HREF, SHOP_HREF } from "@/data/essentials";
import { ApiError, essentials, type EssentialsPaidOrder } from "@/utils/api";
import { cart } from "./cart";
import OrderComplete from "./orderComplete";
import { ShopLoading } from "./essentialsState";
import O from "@/components/guest/originals/originals.module.css";

type State =
  | { kind: "loading" }
  | { kind: "paid" | "pending" | "unpaid"; order: EssentialsPaidOrder }
  | { kind: "missing" }
  | { kind: "error"; message: string };

/**
 * Where Paystack sends the customer back (with ?reference=…). Asks the server
 * whether the payment really went through; the cart is emptied only once it
 * has. Nothing here trusts the address bar.
 */
export default function OrderCompleteView({ reference }: { reference?: string }) {
  const [state, setState] = useState<State>(reference ? { kind: "loading" } : { kind: "missing" });

  const check = useCallback(async () => {
    if (!reference) return;
    try {
      const { data } = await essentials.verify(reference);
      if (data.paid) cart.clear();
      setState({ kind: data.paid ? "paid" : data.pending ? "pending" : "unpaid", order: data });
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) setState({ kind: "missing" });
      else setState({ kind: "error", message: err instanceof ApiError ? err.message : "We couldn't check your payment." });
    }
  }, [reference]);

  useEffect(() => {
    const t = window.setTimeout(check, 0);
    return () => window.clearTimeout(t);
  }, [check]);

  const retry = () => {
    setState({ kind: "loading" });
    check();
  };

  if (state.kind === "loading") return <ShopLoading label="Confirming your payment…" />;

  if (state.kind === "paid") {
    return <OrderComplete order={state.order} />;
  }

  const box = (icon: string, title: string, text: string, action: React.ReactNode) => (
    <div className={O.state}>
      <i className={`bi ${icon}`} style={{ fontSize: 28, color: "var(--ul-primary)" }} />
      <b>{title}</b>
      <span>{text}</span>
      {action}
    </div>
  );

  if (state.kind === "pending") {
    return box(
      "bi-hourglass-split",
      "Your payment is still going through",
      `Bank transfers can take a few minutes. Order ${state.order.reference} is saved; we'll confirm it by email once the money arrives.`,
      <button type="button" className="ul-btn" onClick={retry}>
        <i className="bi bi-arrow-clockwise" /> Check again
      </button>,
    );
  }

  if (state.kind === "unpaid") {
    return box(
      "bi-x-circle",
      "Payment not completed",
      "Your card wasn't charged and your bag is still saved. You can try again.",
      <Link href={CHECKOUT_HREF} className="ul-btn">
        <i className="flaticon-fast-forward-double-right-arrows-symbol" /> Back to checkout
      </Link>,
    );
  }

  if (state.kind === "error") {
    return box(
      "bi-wifi-off",
      "We couldn't check your payment",
      state.message,
      <button type="button" className="ul-btn" onClick={retry}>
        <i className="bi bi-arrow-clockwise" /> Try again
      </button>,
    );
  }

  return box(
    "bi-search",
    "We couldn't find that payment",
    "If you were charged, contact us with your email address and we'll sort it out.",
    <Link href={SHOP_HREF} className="ul-btn">
      <i className="flaticon-fast-forward-double-right-arrows-symbol" /> Back to the shop
    </Link>,
  );
}
