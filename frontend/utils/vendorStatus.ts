import type { VendorApplicationStatus } from "./api";

/**
 * One description of every application status, shared by the vendor badge, the
 * admin badge and the progress tracker.
 *
 * Deliberately a single map: two copies of these colours drift within a month,
 * and a vendor seeing "accepted" in green while the admin table shows amber is
 * the kind of mismatch nobody reports and everybody distrusts.
 */
export type VendorStatusMeta = {
  /** What the vendor is told. Never the internal wording. */
  label: string;
  /** Bootstrap contextual colour, used for the badge background. */
  tone: "secondary" | "info" | "warning" | "success" | "danger" | "dark";
  /** Which step of the 5-step tracker this status sits on (1-indexed). */
  step: number;
  /** Terminal states render the tracker greyed rather than mid-progress. */
  isTerminal?: boolean;
};

/**
 * The five steps come straight from the Application Process strip in
 * new/vendors.html, so the public page and the vendor dashboard tell the same
 * story with the same wording.
 */
export const VENDOR_STEPS = [
  "Apply",
  "Review",
  "Decision",
  "Payment",
  "Market day",
] as const;

export const VENDOR_STATUS: Record<VendorApplicationStatus, VendorStatusMeta> = {
  draft: { label: "Draft", tone: "secondary", step: 1 },
  submitted: { label: "Submitted", tone: "info", step: 2 },
  under_review: { label: "Under review", tone: "info", step: 2 },
  accepted: { label: "Accepted", tone: "success", step: 3 },
  waitlisted: { label: "Waitlisted", tone: "warning", step: 3 },
  rejected: { label: "Not selected", tone: "danger", step: 3, isTerminal: true },
  awaiting_payment: { label: "Payment due", tone: "warning", step: 4 },
  paid: { label: "Paid", tone: "success", step: 4 },
  confirmed: { label: "Confirmed", tone: "success", step: 5 },
  expired: { label: "Expired", tone: "danger", step: 4, isTerminal: true },
  withdrawn: { label: "Withdrawn", tone: "dark", step: 1, isTerminal: true },
  cancelled: { label: "Cancelled", tone: "dark", step: 1, isTerminal: true },
};

export const vendorStatusMeta = (status: VendorApplicationStatus) =>
  VENDOR_STATUS[status] ?? VENDOR_STATUS.draft;

/**
 * The single next thing the vendor should do.
 *
 * The dashboard leads with this: someone should know what is being asked of
 * them in about three seconds, without reading a checklist. Where nothing is
 * being asked, it says who they are waiting on instead — silence reads as a
 * broken page.
 */
export function vendorNextAction(status: VendorApplicationStatus): string {
  switch (status) {
    case "draft":
      return "Finish your application and send it to us.";
    case "submitted":
    case "under_review":
      return "Nothing to do — our team is reviewing your application.";
    case "accepted":
    case "awaiting_payment":
      return "Pay your participation fee to secure your stall.";
    case "paid":
      return "You are paid up. We will confirm your stall closer to the day.";
    case "confirmed":
      return "You are confirmed. Read the event guide before market day.";
    case "waitlisted":
      return "You are on the waitlist. We will be in touch if a place opens.";
    case "rejected":
      return "Not selected for this edition. We would welcome an application next time.";
    case "expired":
      return "The payment deadline passed and your stall was released. Contact us if you still want to trade.";
    case "withdrawn":
      return "You withdrew this application.";
    case "cancelled":
      return "This application was cancelled. Contact us if that is unexpected.";
    default:
      return "";
  }
}

/** Money as the vendor should read it: currency, thousands, two decimals. */
export function formatFee(
  amount: string | number | null | undefined,
  currency: string | null | undefined
): string {
  if (amount === null || amount === undefined || amount === "") return "—";

  const value = typeof amount === "string" ? parseFloat(amount) : amount;
  if (Number.isNaN(value)) return "—";

  return `${currency ?? "NGN"} ${value.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}
