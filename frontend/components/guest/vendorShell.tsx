"use client";

import { usePathname } from "next/navigation";
import { useAuth } from "@/components/providers/authProvider";
import VendorNav from "./vendorNav";

/**
 * Decides whether a /vendor page gets the dashboard chrome.
 *
 * Two routes sit under /vendor but are not dashboard pages, and giving them a
 * sidebar would be wrong in both cases:
 *
 *  - /vendor/login — nobody is signed in yet, so a nav full of links that all
 *    bounce back to this page is noise;
 *  - /vendor/payments/* — the callback and sandbox are transient hand-offs from
 *    the provider. A vendor is watching for one answer, and chrome around it
 *    invites them to click away mid-verification.
 *
 * Everything else gets the shell. It also waits for auth to resolve before
 * drawing the sidebar, so a signed-out visitor never sees a dashboard frame
 * flash before the guard redirects them.
 */

const BARE = ["/vendor/login", "/vendor/payments"];

export default function VendorShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { user, loading } = useAuth();

  const bare = BARE.some((p) => pathname.startsWith(p));

  if (bare) {
    return <main className="ul-vshell-bare">{children}</main>;
  }

  // No sidebar until we know who this is. The guard inside the page handles
  // the redirect; this only avoids drawing chrome around it in the meantime.
  if (loading || !user) {
    return <main className="ul-vshell-bare">{children}</main>;
  }

  return (
    <div className="ul-vshell">
      <VendorNav />
      <main className="ul-vshell-main">{children}</main>
    </div>
  );
}
