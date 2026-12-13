"use client";

import { useEffect, useState } from "react";
import Link from "@/components/layout/siteLink";
import { useSearchParams } from "next/navigation";
import { ApiError, events as eventsApi } from "@/utils/api";

type Result =
  | { kind: "form" }
  | { kind: "verifying" }
  | { kind: "paid"; brand: string }
  | { kind: "already_paid"; brand: string }
  | { kind: "free"; brand: string }
  | { kind: "failed" };

/**
 * The vendor fee form for one pop-up market.
 *
 * A vendor gives the brand name and email they registered with. The backend
 * checks the pair against the event's current selected-vendor list and only
 * then hands back a Paystack checkout URL for that vendor's own fee. Paystack
 * returns the vendor here with ?reference=, which is verified with the
 * provider before saying "paid".
 */
export default function VendorFeePayment({
  slug,
  title,
}: {
  slug: string;
  title: string;
}) {
  const params = useSearchParams();
  const reference = params.get("reference") ?? params.get("trxref");

  const [result, setResult] = useState<Result>(
    reference ? { kind: "verifying" } : { kind: "form" }
  );
  const [brand, setBrand] = useState("");
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Back from Paystack: ask the server (which asks Paystack) what happened.
  useEffect(() => {
    if (!reference) return;
    let active = true;
    eventsApi
      .vendorPayVerify(slug, reference)
      .then((res) => {
        if (!active) return;
        setResult(
          res.data.paid
            ? { kind: "paid", brand: res.data.brand_name }
            : { kind: "failed" }
        );
      })
      .catch(() => active && setResult({ kind: "failed" }));
    return () => {
      active = false;
    };
  }, [slug, reference]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await eventsApi.vendorPay(slug, {
        brand_name: brand,
        email,
      });
      const data = res.data;
      if (data.status === "redirect") {
        window.location.href = data.authorization_url;
        return;
      }
      setResult({ kind: data.status, brand: data.brand_name });
      setSubmitting(false);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.firstError() ?? err.message
          : "Something went wrong. Please try again."
      );
      setSubmitting(false);
    }
  };

  const done = (icon: string, tone: string, heading: string, body: string) => (
    <section className="koje-donate-page">
      <div className="koje-donate-result">
        <div className={`koje-donate-result-icon ${tone}`} aria-hidden="true">
          <i className={`bi ${icon}`} />
        </div>
        <h1>{heading}</h1>
        <p>{body}</p>
        <div className="koje-donate-result-btns">
          <Link href={`/events/${slug}`} className="ul-btn">
            <i className="flaticon-fast-forward-double-right-arrows-symbol" />
            Back to the event
          </Link>
        </div>
      </div>
    </section>
  );

  if (result.kind === "verifying") {
    return done(
      "bi-arrow-repeat",
      "is-waiting",
      "Confirming your payment…",
      "This takes a few seconds. Please don't close this page."
    );
  }
  if (result.kind === "paid") {
    return done(
      "bi-check-lg",
      "is-good",
      "Payment received",
      `Thank you — ${result.brand} is confirmed as a vendor at ${title}. We'll be in touch with the setup details.`
    );
  }
  if (result.kind === "already_paid") {
    return done(
      "bi-check-lg",
      "is-good",
      "You've already paid",
      `${result.brand} has already paid the vendor fee for ${title}. There is nothing more to do.`
    );
  }
  if (result.kind === "free") {
    return done(
      "bi-check-lg",
      "is-good",
      "No fee to pay",
      `${result.brand} is a selected vendor for ${title}, and there is no vendor fee to pay. See you there!`
    );
  }
  if (result.kind === "failed") {
    return (
      <section className="koje-donate-page">
        <div className="koje-donate-result">
          <div className="koje-donate-result-icon is-bad" aria-hidden="true">
            <i className="bi bi-exclamation-lg" />
          </div>
          <h1>Payment not confirmed</h1>
          <p>
            We couldn&rsquo;t confirm this payment. If money left your account,
            contact us with your brand name and we&rsquo;ll sort it out.
          </p>
          <div className="koje-donate-result-btns">
            <button
              type="button"
              className="ul-btn"
              onClick={() => {
                // Drop the reference so a refresh does not re-verify it.
                window.history.replaceState(null, "", `/events/${slug}/vendor-payment`);
                setResult({ kind: "form" });
              }}
            >
              Try again
            </button>
            <Link href="/contact" className="ul-btn ul-btn--outline">
              Contact us
            </Link>
          </div>
        </div>
      </section>
    );
  }

  return (
    <div className="koje-vendor-pay">
      <span className="ul-esection-eyebrow">Vendor Payment</span>
      <h1 className="koje-vendor-pay-title">{title}</h1>
      <p className="koje-vendor-pay-lead">
        Enter the brand name and email you registered with. If your brand has
        been selected, you&rsquo;ll continue to pay your vendor fee.
      </p>

      <form onSubmit={submit} className="ul-sform">
        <div className="form-group">
          <label htmlFor="vp-brand">Brand name *</label>
          <input
            id="vp-brand"
            type="text"
            required
            maxLength={255}
            value={brand}
            onChange={(e) => setBrand(e.target.value)}
            placeholder="Exactly as you registered it"
          />
        </div>

        <div className="form-group">
          <label htmlFor="vp-email">Email address *</label>
          <input
            id="vp-email"
            type="email"
            required
            maxLength={255}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
          />
        </div>

        {error && (
          <p className="koje-vendor-pay-error" role="alert">
            {error}
          </p>
        )}

        <button
          type="submit"
          className="ul-btn"
          disabled={submitting}
          style={{ width: "100%", justifyContent: "center" }}
        >
          <i className="bi bi-lock-fill" />
          {submitting ? "Checking…" : "Continue"}
        </button>
      </form>

      <p className="koje-vendor-pay-note">
        Not registered yet?{" "}
        <Link href={`/events/${slug}/vendor-register`}>Register as a vendor</Link>{" "}
        first — only vendors selected by our team can pay.
      </p>
    </div>
  );
}
