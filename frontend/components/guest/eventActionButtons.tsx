"use client";

import Link from "@/components/layout/siteLink";
import { useEventActions } from "./eventActionsContext";

/**
 * Register / Support / Volunteer, rendered inline as one group.
 *
 * Support follows the admin toggle alone (see eventActionsContext) — it is
 * shown even when no receiving account is configured, because a button that
 * silently disappears reads as a bug. Register stays visible once sign-ups
 * close, disabled and relabelled, for the same reason: a missing button looks
 * broken, while a disabled one answers the question being asked. Volunteer is
 * opt-in per event.
 */
export default function EventActionButtons({
  variant = "hero",
  showClosedRegister = true,
}: {
  /**
   * "hero" sits over the banner and is inline on desktop / stacked on mobile;
   * "sidebar" always stacks full-width inside the details column.
   */
  variant?: "hero" | "sidebar";
  /**
   * Set false where the surrounding copy already says registration is closed —
   * a dead button repeating the heading above it is noise, not an answer.
   */
  showClosedRegister?: boolean;
}) {
  const {
    open,
    canRegister,
    closedReason,
    canDonate,
    canVolunteer,
    isPopup,
    vendorRegisterHref,
  } = useEventActions();

  const showClosed = !canRegister && showClosedRegister;
  // Pop-up markets only offer guest and vendor registration.
  const showVolunteer = canVolunteer && !isPopup;

  if (
    !canDonate &&
    !showVolunteer &&
    !canRegister &&
    !showClosed &&
    !vendorRegisterHref
  )
    return null;

  return (
    <div className={`ul-event-actions ul-event-actions--${variant}`}>
      {canRegister ? (
        <button type="button" className="ul-btn" onClick={() => open("register")}>
          <i className="flaticon-fast-forward-double-right-arrows-symbol" />
          {isPopup ? "Register as Guest" : "Register for this Event"}
        </button>
      ) : showClosed ? (
        // Disabled rather than hidden: someone looking for the button needs to
        // be told it is closed, not left wondering where it went.
        <button
          type="button"
          className="ul-btn ul-btn--disabled"
          disabled
          aria-disabled="true"
          title={
            closedReason === "ended"
              ? "This event has already taken place."
              : "Registration for this event has closed."
          }
        >
          <i className="bi bi-lock-fill" />
          {closedReason === "ended" ? "Event Ended" : "Registration Closed"}
        </button>
      ) : null}

      {/* Pop-up markets only. Vendor sign-ups have their own switch, so this
          can stay open after guest registration closes, or close before it. */}
      {isPopup && vendorRegisterHref && (
        <button type="button" className="ul-btn" onClick={() => open("vendor")}>
          <i className="bi bi-shop" />
          Register as Vendor
        </button>
      )}

      {canDonate && (
        <Link
          type="button"
          target="_blank"
          className="ul-btn ul-btn--ghost"
          // onClick={() => open("support")}          
          href="/donate"
        >
          <i className="bi bi-heart-fill" />
          Support this Event
        </Link>
      )}

      {showVolunteer && (
        <Link
          type="button"
          target="_blank"
          className="ul-btn ul-btn--ghost"
          // onClick={() => open("volunteer")}
          href="/volunteer"
        >
          <i className="bi bi-hand-index-fill" />
          Volunteer Now
        </Link>
      )}
    </div>
  );
}
