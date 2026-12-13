"use client";

import { useEffect, useState } from "react";
import Link from "@/components/layout/siteLink";
import { useSearchParams } from "next/navigation";
import { events as eventsApi } from "@/utils/api";

/**
 * Where the gateway sends the donor back to.
 *
 * Landing here proves nothing: the reference in the URL is a hint that a
 * payment may have completed, so the page asks the server, which asks the
 * provider. A donor who edits the URL sees whatever their reference really
 * did, which for a made-up one is "we could not find that payment".
 *
 * The webhook settles the donation regardless of whether this page is ever
 * opened — someone who closes the tab at the checkout still has their gift
 * recorded. This exists so the donor sees an answer immediately.
 */
export default function DonateCallback() {
  const params = useSearchParams();
  // Paystack appends ?reference=; ?trxref= carries the same value.
  const reference = params.get("reference") ?? params.get("trxref") ?? "";

  const [state, setState] = useState<"checking" | "paid" | "unpaid" | "unknown">(
    reference ? "checking" : "unknown",
  );
  const [amount, setAmount] = useState<{ value: number; currency: string } | null>(null);

  useEffect(() => {
    if (!reference) return;

    let active = true;

    eventsApi
      .donateVerify(reference)
      .then((res) => {
        if (!active) return;
        setAmount({ value: res.data.amount, currency: res.data.currency });
        setState(res.data.paid ? "paid" : "unpaid");
      })
      .catch(() => {
        if (active) setState("unknown");
      });

    return () => {
      active = false;
    };
  }, [reference]);

  return (
    <section className="ul-section-spacing koje-donate-page">
      <div className="ul-container">
        <div className="koje-donate-result">
          {state === "checking" && (
            <>
              <div className="koje-donate-result-icon is-waiting" aria-hidden="true">
                <i className="bi bi-arrow-repeat"></i>
              </div>
              <h1>Confirming your donation…</h1>
              <p>One moment while we check this with our payment provider.</p>
            </>
          )}

          {state === "paid" && (
            <>
              <div className="koje-donate-result-icon is-good" aria-hidden="true">
                <i className="bi bi-check-lg"></i>
              </div>
              <h1>Thank you</h1>
              <p>
                Your donation
                {amount
                  ? ` of ${amount.currency} ${amount.value.toLocaleString()}`
                  : ""}{" "}
                has gone through. A receipt is on its way to your email.
              </p>
              <div className="koje-donate-result-btns">
                <Link href="/" className="ul-btn">
                  <i className="flaticon-fast-forward-double-right-arrows-symbol" />
                  Back to the site
                </Link>
                <Link href="/events" className="ul-btn ul-btn--outline">
                  <i className="flaticon-fast-forward-double-right-arrows-symbol" />
                  See our events
                </Link>
              </div>
            </>
          )}

          {state === "unpaid" && (
            <>
              <div className="koje-donate-result-icon is-bad" aria-hidden="true">
                <i className="bi bi-exclamation-lg"></i>
              </div>
              <h1>That payment did not complete</h1>
              <p>
                Nothing has been taken from your account. You are welcome to try
                again, or transfer to us directly instead.
              </p>
              <div className="koje-donate-result-btns">
                <Link href="/donate" className="ul-btn">
                  <i className="flaticon-fast-forward-double-right-arrows-symbol" />
                  Try again
                </Link>
                <Link href="/contact" className="ul-btn ul-btn--outline">
                  <i className="flaticon-fast-forward-double-right-arrows-symbol" />
                  Get in touch
                </Link>
              </div>
            </>
          )}

          {state === "unknown" && (
            <>
              <div className="koje-donate-result-icon is-bad" aria-hidden="true">
                <i className="bi bi-question-lg"></i>
              </div>
              <h1>We could not check that payment</h1>
              {/* Deliberately not "your donation failed": we do not know that.
                  If money did leave their account the webhook still records it,
                  so the honest answer is that we cannot tell from here. */}
              <p>
                If money has left your account your gift is safe — our records
                update automatically. Get in touch and we will confirm.
              </p>
              <div className="koje-donate-result-btns">
                <Link href="/contact" className="ul-btn">
                  <i className="flaticon-fast-forward-double-right-arrows-symbol" />
                  Get in touch
                </Link>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
