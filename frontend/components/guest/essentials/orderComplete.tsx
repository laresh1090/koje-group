"use client";

import { useState } from "react";
import Link from "@/components/layout/siteLink";
import { ESSENTIALS_BASE, SHOP_HREF, naira } from "@/data/essentials";
import { imageUrl, type EssentialsPaidOrder } from "@/utils/api";
import S from "./essentials.module.css";

/** "Thank you" page after payment: what was bought, where it goes, what happens next. */
export default function OrderComplete({ order }: { order: EssentialsPaidOrder }) {
  const [copied, setCopied] = useState(false);
  const pickup = order.method === "pickup";
  const count = order.items.reduce((n, i) => n + i.qty, 0);

  const steps = [
    { title: "Order confirmed", text: "Paid and saved" },
    { title: "We pack it", text: "Checked with care" },
    pickup ? { title: "Ready to collect", text: "We email you" } : { title: "On its way", text: "We email you" },
  ];

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(order.reference);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked: the number is on screen anyway */
    }
  };

  return (
    <div className={S.done}>
      <span className={S.doneIcon} aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20 6 9 17l-5-5" />
        </svg>
      </span>
      <span className="ul-section-sub-title">Payment Received</span>
      <h1 className={S.doneTitle}>Thank you, {order.name.split(" ")[0]}!</h1>
      <p className={S.doneText}>
        Your order is confirmed. We&apos;ve emailed your receipt to <b>{order.email}</b>.
      </p>

      <ol className={S.doneTrack}>
        {steps.map((s, i) => (
          <li key={s.title} className={i === 0 ? S.doneTrackOn : undefined}>
            <span>{i === 0 ? <i className="bi bi-check-lg" aria-hidden="true" /> : i + 1}</span>
            <b>{s.title}</b>
            <small>{s.text}</small>
          </li>
        ))}
      </ol>

      <div className={`${S.summary} ${S.doneReceipt}`}>
        <div className={S.doneReceiptHead}>
          <div>
            <small>Order number</small>
            <b>{order.reference}</b>
          </div>
          <button type="button" className="ul-btn ul-btn--sm ul-btn--outline" onClick={copy}>
            <i className={`bi ${copied ? "bi-check2" : "bi-copy"}`} aria-hidden="true" /> {copied ? "Copied" : "Copy"}
          </button>
        </div>

        <ul className={S.miniLines}>
          {order.items.map((item, i) => (
            <li key={`${item.slug}-${item.size}-${item.color}-${i}`}>
              <span className={S.miniImg}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {item.image && <img src={imageUrl(item.image) ?? ""} alt="" />}
                <i>{item.qty}</i>
              </span>
              <span className={S.miniInfo}>
                <b>{item.name}</b>
                <small>
                  Size {item.size}
                  {item.color ? ` · ${item.color}` : ""}
                </small>
              </span>
              <span>{naira(item.line_total)}</span>
            </li>
          ))}
        </ul>

        <dl>
          <div>
            <dt>
              Subtotal <small>({count} item{count === 1 ? "" : "s"})</small>
            </dt>
            <dd>{naira(order.subtotal)}</dd>
          </div>
          {order.discount > 0 && (
            <div>
              <dt>Discount{order.discount_code ? ` · ${order.discount_code}` : ""}</dt>
              <dd>−{naira(order.discount)}</dd>
            </div>
          )}
          <div>
            <dt>{pickup ? "Pickup" : `Delivery${order.place_name ? ` · ${order.place_name}` : ""}`}</dt>
            <dd>{order.delivery_fee ? naira(order.delivery_fee) : "Free"}</dd>
          </div>
          <div className={S.totalRow}>
            <dt>
              Total paid <small>(VAT included)</small>
            </dt>
            <dd>{naira(order.total)}</dd>
          </div>
        </dl>

        <div className={S.donePlace}>
          <i className={`bi ${pickup ? "bi-shop" : "bi-geo-alt"}`} aria-hidden="true" />
          {pickup ? (
            <div>
              <b>Collect from {order.place_name}</b>
              {order.place_detail && <span>{order.place_detail}</span>}
              <span>Bring your order number. We&apos;ll email you when it&apos;s ready.</span>
            </div>
          ) : (
            <div>
              <b>Delivering to {order.name}</b>
              <span>
                {[order.address, order.city, order.state].filter(Boolean).join(", ")}
                {order.landmark ? ` (near ${order.landmark})` : ""}
              </span>
              {order.place_detail && <span>Usually arrives in {order.place_detail}.</span>}
            </div>
          )}
        </div>
      </div>

      <div className="d-flex flex-wrap justify-content-center gap-3">
        <Link href={SHOP_HREF} className="ul-btn">
          <i className="flaticon-fast-forward-double-right-arrows-symbol" /> Keep Shopping
        </Link>
        <Link href={`${ESSENTIALS_BASE}/contact`} className="ul-btn ul-btn--outline">
          <i className="flaticon-fast-forward-double-right-arrows-symbol" /> Need Help?
        </Link>
      </div>
    </div>
  );
}
