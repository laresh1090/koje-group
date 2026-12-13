"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/components/providers/authProvider";

/**
 * The dashboard's own header, in place of the marketing site's.
 *
 * Carries what the sidebar should not: the menu button on small screens, the
 * name of where you are, and the account block. The sidebar is for navigation
 * between sections; this is for the current page and the person looking at it.
 *
 * Search is deliberately absent. The reference has one, but there is no
 * cross-portal search endpoint behind it here, and a box that does nothing is
 * worse than no box. Each list page has its own filter.
 */

/** Longest path first, so /admin/events/new does not match /admin/events. */
const TITLES: [string, string][] = [
  ["/admin/events/new", "Create Event"],
  ["/admin/events", "Events"],
  ["/admin/registrations", "Registrations"],
  ["/admin/feedback", "Event Feedback"],
  ["/admin/vendor-applications", "Vendor Applications"],
  ["/admin/vendor-stats", "Vendor Stats"],
  ["/admin/vendors", "Vendors"],
  ["/admin/essentials/orders", "Essentials Orders"],
  ["/admin/essentials/products/new", "Add Product"],
  ["/admin/essentials/products", "Products"],
  ["/admin/essentials/categories", "Categories"],
  ["/admin/essentials/delivery", "Delivery & Pickup"],
  ["/admin/essentials/discounts", "Discount Codes"],
  ["/admin/essentials/settings", "Store Settings"],
  ["/admin/originals/orders", "Outfit Orders"],
  ["/admin/originals/bulk-requests", "Uniform & Bulk Requests"],
  ["/admin/originals/outfits/new", "Add Outfit"],
  ["/admin/originals/outfits", "Outfits"],
  ["/admin/originals/collections", "Collections"],
  ["/admin/originals/guide", "Measuring Guide"],
  ["/admin/payments", "Payments"],
  ["/admin/donation-accounts", "Donation Accounts"],
  ["/admin/donations", "Donations"],
  ["/admin/volunteers", "Volunteers"],
  ["/admin/questionnaires", "Questionnaires"],
  ["/admin/messages", "Messages"],
  ["/admin/newsletter", "Newsletter"],
  ["/admin/campaigns", "Campaigns"],
  ["/admin/email-schedule", "Follow-up Schedule"],
  ["/admin/forms", "Edit Forms"],
  ["/admin", "Dashboard"],
];

export default function AdminHeader({
  onOpenMenu,
}: {
  onOpenMenu: () => void;
}) {
  const { user } = useAuth();
  const pathname = usePathname();

  const title = TITLES.find(([href]) => pathname.startsWith(href))?.[1] ?? "Admin";

  const initials = (user?.name ?? "")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <header className="koje-dash-header">
      <div className="koje-dash-header-left">
        <button
          type="button"
          className="koje-dash-menu-btn"
          onClick={onOpenMenu}
          aria-label="Open menu"
        >
          <i className="bi bi-list" aria-hidden="true" />
        </button>
        <span className="koje-dash-title">{title}</span>
      </div>

      <div className="koje-dash-header-right">
        {/* Opens in a new tab: leaving a half-finished page to look at the
            public site and losing it is worse than an extra tab. */}
        <Link
          href="/"
          target="_blank"
          rel="noopener"
          className="koje-dash-icon-btn"
          title="View site"
        >
          <i className="bi bi-box-arrow-up-right" aria-hidden="true" />
          <span className="visually-hidden">View site (opens in a new tab)</span>
        </Link>

        {user && (
          <div className="koje-dash-user">
            <span className="koje-dash-avatar" aria-hidden="true">
              {initials || "?"}
            </span>
            <span className="koje-dash-user-name">{user.name}</span>
          </div>
        )}
      </div>
    </header>
  );
}
