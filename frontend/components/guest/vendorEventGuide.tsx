"use client";

import { useState } from "react";
import { ApiError, vendorExtras, type VendorGuide } from "@/utils/api";

/**
 * The event guide and the vendor agreement.
 *
 * The guide is rich text written per edition — venue, setup time, parking,
 * loading, rules, who to call on the day. One prose field rather than fifteen
 * structured ones, because the content genuinely differs per venue and an admin
 * writing prose is faster than an admin filling boxes.
 */
export default function VendorEventGuide({
  applicationId,
  guide,
  agreementAccepted,
  onAccepted,
}: {
  applicationId: number;
  guide: VendorGuide;
  agreementAccepted: boolean;
  onAccepted: () => void;
}) {
  const [accepting, setAccepting] = useState(false);
  const [checked, setChecked] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const accept = async () => {
    setAccepting(true);
    setError(null);

    try {
      await vendorExtras.acceptAgreement(applicationId);
      onAccepted();
    } catch (e) {
      setError(
        e instanceof ApiError
          ? (e.firstError() ?? e.message)
          : "We could not record that."
      );
      setAccepting(false);
    }
  };

  if (!guide.unlocked) {
    return (
      <div className="ul-vendor-card ul-vendor-locked">
        <h3 className="ul-service-title">Event guide</h3>
        <p className="ul-vendor-lock-reason mb-0">
          Setup times, parking, loading and the rules for the day. Unlocks when
          your payment is confirmed.
        </p>
      </div>
    );
  }

  return (
    <>
      {error && <div className="alert alert-danger">{error}</div>}

      <div className="ul-vendor-card mb-4">
        <h3 className="ul-service-title mb-3">Event guide</h3>

        {guide.venue && (
          <p className="mb-1">
            <strong>Venue:</strong> {guide.venue}
            {guide.address ? `, ${guide.address}` : ""}
          </p>
        )}

        {guide.starts_at && (
          <p className="mb-3">
            <strong>Doors:</strong>{" "}
            {new Date(guide.starts_at).toLocaleString(undefined, {
              weekday: "long",
              day: "numeric",
              month: "long",
              hour: "numeric",
              minute: "2-digit",
            })}
          </p>
        )}

        {guide.has_guide && guide.guide ? (
          // Written by an admin in the same rich editor the campaigns use, so
          // the markup is ours rather than arbitrary user input.
          <div dangerouslySetInnerHTML={{ __html: guide.guide }} />
        ) : (
          <p className="ul-vendor-due mb-0">
            The full guide for this edition is being written. We will email you
            when it is ready.
          </p>
        )}
      </div>

      {guide.marketing_copy && (
        <div className="ul-vendor-card mb-4">
          <h3 className="ul-service-title mb-2">Captions and hashtags</h3>
          <p className="ul-vendor-due">
            Copy these straight into your posts.
          </p>
          <div dangerouslySetInnerHTML={{ __html: guide.marketing_copy }} />
        </div>
      )}

      {guide.agreement_body && (
        <div className="ul-vendor-card">
          <h3 className="ul-service-title mb-2">
            Vendor agreement
            {guide.agreement_version ? ` (v${guide.agreement_version})` : ""}
          </h3>

          <div
            className="mb-3"
            style={{ maxHeight: 320, overflowY: "auto" }}
            dangerouslySetInnerHTML={{ __html: guide.agreement_body }}
          />

          {agreementAccepted ? (
            <p className="mb-0">
              <i className="bi bi-check-lg" /> You accepted this agreement.
            </p>
          ) : (
            <>
              <label
                htmlFor="vendor-agreement"
                className="ul-checkbox-wrapper d-block mb-3"
                style={{ cursor: "pointer" }}
              >
                <input
                  type="checkbox"
                  id="vendor-agreement"
                  hidden
                  checked={checked}
                  onChange={(e) => setChecked(e.target.checked)}
                />
                <span className="ul-checkbox">
                  <i className="flaticon-tick" />
                </span>
                <span className="ul-checkbox-txt">
                  I have read and agree to the vendor terms above.
                </span>
              </label>

              <button
                type="button"
                className="ul-btn"
                disabled={!checked || accepting}
                onClick={accept}
              >
                {accepting ? "Saving…" : "Accept agreement"}
              </button>
            </>
          )}
        </div>
      )}
    </>
  );
}
