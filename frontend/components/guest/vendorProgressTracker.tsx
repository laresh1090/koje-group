"use client";

import type { VendorApplicationStatus } from "@/utils/api";
import { VENDOR_STEPS, vendorStatusMeta } from "@/utils/vendorStatus";

/**
 * The five-step application journey.
 *
 * Ported from the Application Process section of new/vendors.html (lines
 * 328-393) — same numbered circles, same grid, same wording. The template
 * already told this story as static marketing copy; this makes it live, so a
 * vendor sees their real position in the same picture they read before applying.
 *
 * Used in three places: the public vendors page (nothing highlighted), the
 * dashboard, and the application detail page.
 */
export default function VendorProgressTracker({
  status,
  compact = false,
}: {
  /** Omit on the public page, where no one application is being shown. */
  status?: VendorApplicationStatus;
  /** Drops the descriptions for the dashboard, which is denser. */
  compact?: boolean;
}) {
  const meta = status ? vendorStatusMeta(status) : null;
  const current = meta?.step ?? 0;

  // A rejected or expired application must not render as though it is still
  // moving forward — the strip greys out and the banner above it carries the
  // real message.
  const halted = meta?.isTerminal ?? false;

  const descriptions = [
    "Complete the vendor application form with your brand details.",
    "Our team reviews your application within 3-5 business days.",
    "Receive your decision by email, with the next steps.",
    "Pay your participation fee and receive your stall details.",
    "Arrive, set up your stall, and get ready to sell.",
  ];

  return (
    <div className="row row-cols-lg-5 row-cols-md-3 row-cols-sm-2 row-cols-1 gy-4 justify-content-center">
      {VENDOR_STEPS.map((label, i) => {
        const step = i + 1;
        const done = !halted && step < current;
        const active = !halted && step === current;

        return (
          <div className="col" key={label}>
            <div className="ul-feature text-center">
              <div className="ul-feature-icon ul-vendor-step-icon">
                <span
                  className={
                    "ul-vendor-step" +
                    (done ? " ul-vendor-step--done" : "") +
                    (active ? " ul-vendor-step--active" : "") +
                    (halted ? " ul-vendor-step--halted" : "")
                  }
                  aria-hidden="true"
                >
                  {done ? <i className="bi bi-check-lg" /> : step}
                </span>
              </div>

              <h3 className="ul-feature-title">{label}</h3>

              {!compact && (
                <p className="ul-vendor-step-descr">{descriptions[i]}</p>
              )}

              {active && (
                <span className="ul-vendor-step-you">You are here</span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
