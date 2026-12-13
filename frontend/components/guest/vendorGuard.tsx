"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/components/providers/authProvider";

/**
 * Client-side gate for vendor pages.
 *
 * A UX redirect ONLY — exactly like AdminGuard. The real boundary is
 * VendorProfilePolicy and VendorApplicationPolicy on the backend, which decide
 * ownership per record. Anyone who wants another vendor's data would simply call
 * the API directly, so nothing here is protecting anything; it exists so a
 * signed-out visitor lands on the login page instead of an empty dashboard.
 *
 * Unlike the admin guard, this requires only a signed-in user: being a vendor is
 * not a role (one person can be a vendor, a donor and an attendee at once), so
 * there is no flag to check. Whether they own a given business is a per-record
 * question the API answers.
 */
export default function VendorGuard({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (loading || user) return;

    // The VENDOR door, not /admin/login — that page refuses any account whose
    // role is not admin, so sending a vendor there tells them they lack admin
    // access and leaves them stuck.
    //
    // Carry the intended page through the round trip, so applying does not dump
    // someone on a generic dashboard having lost the event they clicked.
    router.replace(`/vendor/login?next=${encodeURIComponent(pathname)}`);
  }, [loading, user, router, pathname]);

  if (loading) {
    return (
      <section className="ul-section-spacing">
        <div className="ul-container">
          <p>Loading…</p>
        </div>
      </section>
    );
  }

  if (!user) return null;

  return <>{children}</>;
}
