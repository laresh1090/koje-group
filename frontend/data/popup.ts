/**
 * The site-wide offer popup. Sample settings for the UI stage: the admin
 * "Popup" screen will own these later (docs/plans/essentials/00-MASTER-PLAN.md §12).
 *
 * Preview it any time with ?popup=show, or the "Show popup" button in the
 * local preview switcher.
 */

export type SiteArm = "group" | "initiative" | "originals" | "essentials";

export type SitePopupSettings = {
  /** Change this when the offer changes so people who closed the old one see the new one. */
  id: string;
  enabled: boolean;
  /** Which parts of the site show it. */
  where: SiteArm[];
  /** Seconds on the page before it opens. */
  delaySeconds: number;
  /** After someone closes or signs up, wait this many days before showing it again. */
  showAgainAfterDays: number;
  /** Optional date window, YYYY-MM-DD (inclusive). */
  startsAt: string | null;
  endsAt: string | null;

  image: string;
  eyebrow: string;
  title: string;
  text: string;
  /** Ask for an email (adds them to the newsletter) before showing the code. */
  collectEmail: boolean;
  /** Discount code revealed after sign-up (or shown straight away if collectEmail is off). */
  code: string | null;
  successTitle: string;
  successText: string;
  button: { text: string; href: string };
};

export const SITE_POPUP: SitePopupSettings = {
  id: "essentials-welcome-10",
  enabled: true,
  where: ["essentials"],
  delaySeconds: 6,
  showAgainAfterDays: 7,
  startsAt: null,
  endsAt: null,

  image: "/images/i/k010.jpg",
  eyebrow: "Koje Essentials",
  title: "Get 10% Off Your First Order",
  text: "Join our list for new arrivals, early access to sales and your welcome discount.",
  collectEmail: true,
  code: "WELCOME10",
  successTitle: "You're In!",
  successText: "Use this code at checkout for 10% off your first order.",
  button: { text: "Start Shopping", href: "/koje-essentials/shop" },
};

/** Pages where a popup would get in the way of finishing something. */
export const POPUP_QUIET_PATHS = ["/cart", "/checkout", "/order-complete", "/account", "/claim-account"];
