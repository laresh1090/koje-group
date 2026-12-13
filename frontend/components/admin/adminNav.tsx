"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/components/providers/authProvider";

/**
 * The admin sidebar.
 *
 * Eighteen destinations is past the point where a flat list can be scanned —
 * Shopify truncates at seven, Stripe ships six. Grouping is what makes the
 * difference between reading a list and hunting through one, so the sections
 * below name the JOB rather than the data: someone chasing an unpaid stall
 * looks under "Money", not under "Vendors", because money is what they are
 * thinking about.
 *
 * Dashboard sits above every group, ungrouped. It is the way back, not a
 * peer of the sections.
 */

type NavLink = {
  href: string;
  label: string;
  icon: string;
  /** Exact match only — /admin would otherwise match every child route. */
  exact?: boolean;
};

type NavGroup = {
  title: string;
  links: NavLink[];
};

const ROOT: NavLink = {
  href: "/admin",
  label: "Dashboard",
  icon: "bi-grid",
  exact: true,
};

const GROUPS: NavGroup[] = [
  {
    title: "Events",
    links: [
      { href: "/admin/events", label: "All Events", icon: "bi-calendar-event" },
      { href: "/admin/events/new", label: "Create Event", icon: "bi-plus-circle" },
      { href: "/admin/registrations", label: "Registrations", icon: "bi-people" },
      { href: "/admin/feedback", label: "Event Feedback", icon: "bi-chat-square-heart" },
    ],
  },
  {
    title: "Vendors",
    links: [
      { href: "/admin/popup-vendors", label: "Pop-up Vendors", icon: "bi-shop-window" },
      { href: "/admin/vendor-applications", label: "Applications", icon: "bi-inbox" },
      { href: "/admin/vendors", label: "Vendors", icon: "bi-shop" },
      { href: "/admin/vendor-stats", label: "Vendor Stats", icon: "bi-graph-up" },
    ],
  },
  {
    title: "Koje Essentials",
    links: [
      { href: "/admin/essentials/orders", label: "Orders", icon: "bi-receipt" },
      { href: "/admin/essentials/products", label: "Products", icon: "bi-bag" },
      { href: "/admin/essentials/categories", label: "Categories", icon: "bi-tags" },
      { href: "/admin/essentials/delivery", label: "Delivery & Pickup", icon: "bi-truck" },
      { href: "/admin/essentials/discounts", label: "Discount Codes", icon: "bi-ticket-perforated" },
      { href: "/admin/essentials/settings", label: "Store Settings", icon: "bi-gear" },
    ],
  },
  {
    title: "Koje Originals",
    links: [
      { href: "/admin/originals/orders", label: "Outfit Orders", icon: "bi-bag-check" },
      { href: "/admin/originals/bulk-requests", label: "Uniforms & Bulk", icon: "bi-boxes" },
      { href: "/admin/originals/outfits", label: "Outfits", icon: "bi-person-standing-dress" },
      { href: "/admin/originals/collections", label: "Collections", icon: "bi-collection" },
      { href: "/admin/originals/guide", label: "Measuring Guide", icon: "bi-rulers" },
    ],
  },
  {
    title: "Money",
    links: [
      { href: "/admin/payments", label: "Payments", icon: "bi-credit-card" },
      { href: "/admin/donations", label: "Donations", icon: "bi-heart" },
      { href: "/admin/donation-accounts", label: "Donation Accounts", icon: "bi-bank" },
    ],
  },
  {
    title: "People",
    links: [
      { href: "/admin/volunteers", label: "Volunteers", icon: "bi-person-raised-hand" },
      { href: "/admin/questionnaires", label: "Questionnaires", icon: "bi-clipboard-check" },
      { href: "/admin/messages", label: "Messages", icon: "bi-chat-left-text" },
    ],
  },
  {
    title: "Email",
    links: [
      { href: "/admin/newsletter", label: "Newsletter", icon: "bi-envelope-paper" },
      { href: "/admin/campaigns", label: "Campaigns", icon: "bi-megaphone" },
      { href: "/admin/email-schedule", label: "Follow-up Schedule", icon: "bi-clock-history" },
    ],
  },
  {
    title: "Settings",
    links: [{ href: "/admin/forms", label: "Edit Forms", icon: "bi-ui-checks" }],
  },
];

/**
 * Longest-first, so /admin/events/new does not light up /admin/events too.
 * Computed once from the same source the nav renders, rather than kept as a
 * second hand-maintained list that can drift out of step.
 */
const ALL = [ROOT, ...GROUPS.flatMap((g) => g.links)];
const BY_LENGTH = [...ALL].sort((a, b) => b.href.length - a.href.length);

export default function AdminNav({ onNavigate }: { onNavigate?: () => void }) {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  const activeHref = BY_LENGTH.find((link) =>
    link.exact ? pathname === link.href : pathname.startsWith(link.href)
  )?.href;

  const handleLogout = async () => {
    await logout();
    router.replace("/admin/login");
  };

  const item = (link: NavLink) => (
    <Link
      key={link.href}
      href={link.href}
      className={`ul-admin-sidebar-link${
        activeHref === link.href ? " active" : ""
      }`}
      // Closed on the tap itself rather than by watching the pathname: tapping
      // the page you are already on changes nothing to watch, and the drawer
      // would sit there over it.
      onClick={onNavigate}
    >
      <i className={`bi ${link.icon}`} aria-hidden="true" />
      <span>{link.label}</span>
    </Link>
  );

  return (
    <aside className="ul-admin-sidebar">
      <Link href="/admin" className="koje-admin-brand" onClick={onNavigate}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/assets/img/k-logo.png" alt="Koje Group" />
      </Link>

      {/* Scrolls on its own so the footer stays pinned and the list never runs
          off the bottom of a short viewport. */}
      <nav className="ul-admin-sidebar-nav">
        {item(ROOT)}

        {GROUPS.map((group) => (
          <div className="koje-nav-group" key={group.title}>
            <span className="koje-nav-group-title">{group.title}</span>
            {group.links.map(item)}
          </div>
        ))}
      </nav>

      <div className="ul-admin-sidebar-footer">
        {user && <span className="ul-admin-sidebar-user">{user.name}</span>}
        <button
          type="button"
          onClick={handleLogout}
          className="ul-btn ul-btn--sm ul-btn--outline"
        >
          <i className="bi bi-box-arrow-right" aria-hidden="true" /> Log out
        </button>
      </div>
    </aside>
  );
}
