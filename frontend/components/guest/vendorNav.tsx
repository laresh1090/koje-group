"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/components/providers/authProvider";

/**
 * The vendor dashboard sidebar.
 *
 * Follows the shape Polaris, Stripe and Linear converged on, because it is a
 * solved problem and inventing a fifth answer helps nobody:
 *
 *  - 240px wide, tinted panel against a white content area, separated by a
 *    1px border rather than a shadow;
 *  - one ungrouped block of primary destinations, capped at seven (Shopify
 *    truncates at seven, Stripe ships six — past that people stop scanning);
 *  - filled-pill active state, 8px radius, no left-border accent;
 *  - a badge on the item that needs attention, so an overdue fee is findable
 *    from any page rather than only from the one that mentions it.
 *
 * On mobile it becomes a drawer, not a bottom tab bar. Tab bars are right at
 * three to five destinations; with six plus a business switcher, a drawer is
 * the honest choice.
 */

type NavLink = {
  href: string;
  label: string;
  icon: string;
  /** Exact match only — otherwise the dashboard root matches every child. */
  exact?: boolean;
};

const LINKS: NavLink[] = [
  { href: "/vendor", label: "Dashboard", icon: "bi-grid", exact: true },
  { href: "/vendor/applications", label: "Applications", icon: "bi-file-earmark-text" },
  { href: "/vendor/profiles", label: "My businesses", icon: "bi-shop" },
  { href: "/vendors", label: "Find a market", icon: "bi-calendar-event", exact: true },
];

export default function VendorNav({
  /** Shown as a badge on Applications — the one thing needing attention. */
  attention = 0,
}: {
  attention?: number;
}) {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  // Escape closes it. A full-screen overlay with no keyboard exit is a trap.
  useEffect(() => {
    if (!open) return;

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const isActive = (link: NavLink) =>
    link.exact ? pathname === link.href : pathname.startsWith(link.href);

  const handleLogout = async () => {
    await logout();
    router.replace("/vendor/login");
  };

  return (
    <>
      {/* Mobile bar. Hidden on desktop, where the sidebar is always present. */}
      <div className="ul-vnav-bar">
        <button
          type="button"
          className="ul-vnav-toggle"
          onClick={() => setOpen(true)}
          aria-label="Open menu"
          aria-expanded={open}
        >
          <i className="bi bi-list" aria-hidden="true" />
        </button>

        <Link href="/vendor" className="ul-vnav-brand">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/assets/img/k-logo.png" alt="Koje Group" height={26} />
        </Link>
      </div>

      {open && (
        <button
          type="button"
          className="ul-vnav-scrim"
          aria-label="Close menu"
          onClick={() => setOpen(false)}
        />
      )}

      <aside className={`ul-vnav${open ? " is-open" : ""}`}>
        {/* Context slot, 56px, aligned with the mobile bar height so the
            sidebar top lines up with the content header on every breakpoint. */}
        <div className="ul-vnav-context">
          <Link href="/vendor" className="ul-vnav-brand">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/assets/img/k-logo.png" alt="Koje Group" height={30} />
          </Link>

          <button
            type="button"
            className="ul-vnav-close"
            onClick={() => setOpen(false)}
            aria-label="Close menu"
          >
            <i className="bi bi-x-lg" aria-hidden="true" />
          </button>
        </div>

        <nav className="ul-vnav-links">
          {LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`ul-vnav-link${isActive(link) ? " is-active" : ""}`}
              // Closed on the tap itself, not by watching the pathname:
              // tapping the page you are already on changes nothing to watch,
              // and the drawer would sit there over it.
              onClick={() => setOpen(false)}
            >
              <i className={`bi ${link.icon}`} aria-hidden="true" />
              <span>{link.label}</span>

              {/* Only on Applications, and only when something is genuinely
                  waiting. A badge that is always there stops being a signal. */}
              {link.href === "/vendor/applications" && attention > 0 && (
                <span className="ul-vnav-badge" aria-label={`${attention} need attention`}>
                  {attention}
                </span>
              )}
            </Link>
          ))}
        </nav>

        <div className="ul-vnav-foot">
          {/* Same reasoning as the admin sidebar: the dashboard carries no site
              header, so the way back to the public site lives here. New tab, so
              nobody loses a half-finished application to it. */}
          <a
            href="/"
            target="_blank"
            rel="noopener"
            className="koje-admin-viewsite"
          >
            <i className="bi bi-box-arrow-up-right" aria-hidden="true" /> View site
          </a>

          {user && (
            <div className="ul-vnav-user">
              <span className="ul-vnav-avatar" aria-hidden="true">
                {user.name?.charAt(0).toUpperCase() ?? "V"}
              </span>
              <span className="ul-vnav-name">{user.name}</span>
            </div>
          )}

          <button type="button" className="ul-vnav-out" onClick={handleLogout}>
            <i className="bi bi-box-arrow-right" aria-hidden="true" /> Sign out
          </button>
        </div>
      </aside>
    </>
  );
}
