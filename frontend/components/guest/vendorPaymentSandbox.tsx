"use client";

import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { formatFee } from "@/utils/vendorStatus";

/**
 * Stands in for the payment provider's checkout page.
 *
 * Only ever reached while the backend has PlaceholderGateway bound — that is,
 * while there are no Paystack credentials. It exists so the whole payment
 * journey (start → leave the site → come back → verify → unlock) can be walked
 * and demonstrated before any keys arrive. Once PAYSTACK_SECRET_KEY is set, the
 * gateway sends people to Paystack instead and nothing routes here.
 *
 * It takes no card details and moves no money. "Complete payment" just returns
 * to the callback with the reference, which is the only thing a real provider
 * gives us that matters — everything else is verified server-side.
 */
export default function VendorPaymentSandbox() {
  const params = useSearchParams();

  const reference = params.get("reference");
  const amount = params.get("amount");
  const callback = params.get("callback");

  const proceed = () => {
    if (!callback || !reference) return;
    const url = new URL(callback);
    url.searchParams.set("reference", reference);
    window.location.href = url.toString();
  };

  return (
    <section className="ul-section-spacing">
      <div className="ul-container">
        <div className="ul-vendor-card ul-vendor-card--accent">
          <span className="ul-vendor-status bg-warning text-dark">
            Test mode
          </span>

          <h2 className="ul-section-title mt-3">Simulated checkout</h2>

          <p>
            This stands in for the payment provider while Koje is not yet
            connected to one. <strong>No money moves</strong> and no card details
            are taken.
          </p>

          {amount && (
            <div className="ul-vendor-fee">{formatFee(amount, "NGN")}</div>
          )}

          {reference && (
            <p className="ul-vendor-due">Reference: {reference}</p>
          )}

          <div className="d-flex flex-wrap gap-2 mt-3">
            <button
              type="button"
              className="ul-btn"
              onClick={proceed}
              disabled={!callback || !reference}
            >
              Complete payment
            </button>

            <Link href="/vendor" className="ul-btn ul-btn--outline">
              Cancel
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
