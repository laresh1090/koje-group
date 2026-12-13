"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import AdminGuard from "@/components/admin/adminGuard";
import AdminNav from "@/components/admin/adminNav";
import AdminHeader from "@/components/admin/adminHeader";

/**
 * Wraps an admin page: the guard, a sidebar, a header, and the content.
 *
 * The sidebar was a horizontal scrolling strip on small screens. That held up
 * while the links were one flat run; grouped under headings it does not, so
 * below lg it is now a drawer that slides in over the page — the same pattern
 * the vendor shell already uses, and what the reference dashboard does.
 */
export default function AdminShell({ children }: { children: React.ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname();

  /* Navigating closes the drawer, or it sits open over the page it just took
     you to. Adjusted during render by comparing against the path the drawer
     was opened on, rather than in an effect: setting state synchronously in an
     effect cascades an extra render, and React's compiler rejects it. */
  const [openedAt, setOpenedAt] = useState(pathname);
  if (openedAt !== pathname) {
    setOpenedAt(pathname);
    if (menuOpen) setMenuOpen(false);
  }

  // Escape closes it, as it does every other overlay on the site.
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  return (
    <AdminGuard>
      <div className={`ul-admin${menuOpen ? " is-menu-open" : ""}`}>
        <div className="ul-admin-layout">
          {/* Sits under the drawer and closes it. Only rendered while open, so
              it never intercepts clicks on a normal page. */}
          {menuOpen && (
            <button
              type="button"
              className="koje-dash-scrim"
              onClick={() => setMenuOpen(false)}
              aria-label="Close menu"
            />
          )}

          <AdminNav />

          <div className="koje-dash-body">
            <AdminHeader onOpenMenu={() => setMenuOpen(true)} />
            <main className="ul-admin-content">{children}</main>
          </div>
        </div>
      </div>
    </AdminGuard>
  );
}
