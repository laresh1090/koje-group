"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { ApiError, vendor } from "@/utils/api";
import { formatFee } from "@/utils/vendorStatus";

/**
 * Where the payment provider sends the vendor back to.
 *
 * This page does NOT decide that a payment worked. It hands the reference to the
 * API, which asks the provider server-side. The webhook is the real source of
 * truth; this call only means the vendor sees an answer now rather than waiting
 * on a webhook that may land seconds later.
 *
 * A verify that comes back unconfirmed is therefore reported as "still
 * processing", not as failure: the webhook and the redirect race, and telling
 * someone their payment failed when it is merely in flight is worse than asking
 * them to wait.
 */
export default function VendorPaymentCallback() {
  const params = useSearchParams();
  const reference = params.get("reference") ?? params.get("trxref");

  // A missing reference is knowable at render time, so it is the initial state
  // rather than something an effect sets — setting it in the effect body would
  // be a cascading render for a fact we already have.
  const [state, setState] = useState<"checking" | "confirmed" | "pending" | "error">(
    reference ? "checking" : "error"
  );
  const [detail, setDetail] = useState<{ amount: string; currency: string } | null>(
    null
  );
  const [message, setMessage] = useState<string | null>(
    reference ? null : "We could not tell which payment this was."
  );

  useEffect(() => {
    if (!reference) return;

    let cancelled = false;

    vendor.payments
      .verify(reference)
      .then((res) => {
        if (cancelled) return;
        setDetail({ amount: res.data.amount, currency: res.data.currency });
        setState(res.data.confirmed ? "confirmed" : "pending");
      })
      .catch((e) => {
        if (cancelled) return;
        setState("error");
        setMessage(
          e instanceof ApiError
            ? e.message
            : "We could not confirm that payment yet."
        );
      });

    return () => {
      cancelled = true;
    };
  }, [reference]);

  return (
    <section className="ul-section-spacing">
      <div className="ul-container">
        <div className="ul-vendor-card ul-vendor-card--accent">
          {state === "checking" && (
            <>
              <h2 className="ul-section-title">Checking your payment…</h2>
              <p className="mb-0">
                One moment while we confirm this with the payment provider.
              </p>
            </>
          )}

          {state === "confirmed" && (
            <>
              <h2 className="ul-section-title">Payment received</h2>
              {detail && (
                <div className="ul-vendor-fee">
                  {formatFee(detail.amount, detail.currency)}
                </div>
              )}
              <p>
                You are paid up. Your receipt is on its way by email, and your
                vendor resources are now unlocked.
              </p>
              <Link href="/vendor" className="ul-btn">
                Back to your dashboard
              </Link>
            </>
          )}

          {state === "pending" && (
            <>
              <h2 className="ul-section-title">Still processing</h2>
              <p>
                Your payment has not come through to us yet. This is usually a
                short delay — we will email you as soon as it is confirmed, and
                your dashboard will update on its own.
              </p>
              <p className="ul-vendor-due">
                There is no need to pay again. If nothing arrives within an hour,
                reply to any of our emails and we will look into it.
              </p>
              <Link href="/vendor" className="ul-btn">
                Back to your dashboard
              </Link>
            </>
          )}

          {state === "error" && (
            <>
              <h2 className="ul-section-title">We could not confirm that</h2>
              <p>{message}</p>
              <p className="ul-vendor-due">
                If money left your account, do not pay again — contact us and we
                will trace it.
              </p>
              <Link href="/vendor" className="ul-btn">
                Back to your dashboard
              </Link>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
