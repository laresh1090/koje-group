"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";
import type { DonationAccount } from "@/utils/api";

type Panel = "register" | "vendor" | "support" | "volunteer" | null;

/** Why sign-ups are closed: the event is over, or the team closed them. */
export type RegistrationClosedReason = "ended" | "closed" | null;

type EventActionsValue = {
  open: (panel: Exclude<Panel, null>) => void;
  close: () => void;
  panel: Panel;
  canRegister: boolean;
  /** Set whenever canRegister is false, so the button can say why. */
  closedReason: RegistrationClosedReason;
  /** True only when donations are on AND an account resolved — see canDonate. */
  canDonate: boolean;
  canVolunteer: boolean;
  accounts: DonationAccount[];
  /** A pop-up market: Register splits into "as Guest" and "as Vendor". */
  isPopup: boolean;
  /** Where "Register as Vendor" goes. Null when vendor sign-ups are closed. */
  vendorRegisterHref: string | null;
};

const EventActionsContext = createContext<EventActionsValue | null>(null);

/**
 * Shares one modal state across every entry point on the event page, so the
 * breadcrumb button and the sidebar button drive the same modal instance rather
 * than each rendering their own.
 *
 * Only one panel is open at a time — opening Support closes Register.
 */
export function EventActionsProvider({
  canRegister,
  closedReason = null,
  donationsEnabled,
  volunteersEnabled,
  accounts,
  initialPanel = null,
  isPopup = false,
  vendorRegisterHref = null,
  children,
}: {
  canRegister: boolean;
  closedReason?: RegistrationClosedReason;
  donationsEnabled: boolean;
  volunteersEnabled: boolean;
  accounts: DonationAccount[];
  /** Panel to open on arrival, from the URL. See the note on `panel` below. */
  initialPanel?: Panel;
  isPopup?: boolean;
  vendorRegisterHref?: string | null;
  children: React.ReactNode;
}) {
  /* Which panel is open on arrival, if any. The event page reads `?support=1`
     from its own server-side searchParams and passes it here, so the Donate
     button on an event card lands on the gift rather than on the page above
     it. Deliberately not read with useSearchParams: this provider wraps the
     whole page, and doing so would drag all of it out of prerendering. */
  const [panel, setPanel] = useState<Panel>(
    initialPanel === "support" && donationsEnabled
      ? "support"
      : initialPanel === "register" && canRegister
        ? "register"
        : initialPanel === "vendor" && isPopup && vendorRegisterHref
          ? "vendor"
          : null,
  );

  // The admin toggle is the ONLY thing that hides Support. It is deliberately
  // not conditioned on an account existing: the button should always be offered
  // unless donations were switched off for the event. When no account is
  // configured the modal says so and points people at the contact page, rather
  // than the button silently vanishing — which looked like a bug, not a choice.
  const canDonate = donationsEnabled;

  const open = useCallback(
    (next: Exclude<Panel, null>) => {
      if (next === "register" && !canRegister) return;
      if (next === "vendor" && !(isPopup && vendorRegisterHref)) return;
      if (next === "support" && !canDonate) return;
      if (next === "volunteer" && !volunteersEnabled) return;
      setPanel(next);
    },
    [canRegister, canDonate, volunteersEnabled, isPopup, vendorRegisterHref]
  );

  const close = useCallback(() => setPanel(null), []);

  const value = useMemo(
    () => ({
      open,
      close,
      panel,
      canRegister,
      closedReason,
      canDonate,
      canVolunteer: volunteersEnabled,
      accounts,
      isPopup,
      vendorRegisterHref,
    }),
    [
      open,
      close,
      panel,
      canRegister,
      closedReason,
      canDonate,
      volunteersEnabled,
      accounts,
      isPopup,
      vendorRegisterHref,
    ]
  );

  return (
    <EventActionsContext.Provider value={value}>
      {children}
    </EventActionsContext.Provider>
  );
}

export function useEventActions() {
  const ctx = useContext(EventActionsContext);
  if (!ctx) {
    throw new Error("useEventActions must be used within EventActionsProvider");
  }
  return ctx;
}
