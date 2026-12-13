"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/providers/authProvider";

/**
 * Client-side gate for admin pages. Redirects to /admin/login when there is no
 * authenticated admin. (The API itself also enforces admin access, so this is a
 * UX guard, not the security boundary.)
 */
export default function AdminGuard({ children }: { children: React.ReactNode }) {
  const { user, loading, isAdmin } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!user || !isAdmin) {
      router.replace("/admin/login");
    }
  }, [loading, user, isAdmin, router]);

  if (loading) {
    return (
      <div className="ul-admin">
        <div style={{ padding: "clamp(24px, 4vw, 60px)" }}>
          <p>Loading…</p>
        </div>
      </div>
    );
  }

  if (!user || !isAdmin) return null;

  return <>{children}</>;
}
