"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/providers/authProvider";
import { ApiError } from "@/utils/api";

export default function AdminLoginPage() {
  const { login, user, isAdmin, loading } = useAuth();
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Already logged in as admin? Skip to the dashboard.
  useEffect(() => {
    if (!loading && user && isAdmin) router.replace("/admin");
  }, [loading, user, isAdmin, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const u = await login(email, password);
      if (u.role !== "admin") {
        setError("This account does not have admin access.");
        setSubmitting(false);
        return;
      }
      router.replace("/admin");
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.firstError() ?? err.message
          : "Login failed. Please try again."
      );
      setSubmitting(false);
    }
  };

  return (
    <div >
      <div className="ul-admin-login">
        <div className="ul-admin-card">
          <h1
            className="ul-section-title"
            style={{ fontSize: "clamp(22px,2.4vw,30px)", marginBottom: "0.5rem" }}
          >
            Admin Login
          </h1>
          <p style={{ color: "#666", marginBottom: "1.5rem" }}>
            Sign in to manage events and registrations.
          </p>

          <form onSubmit={handleSubmit} className="ul-admin-form">
            <div className="form-group">
              <label htmlFor="admin-email">Email</label>
              <input
                id="admin-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@koje.test"
              />
            </div>

            <div className="form-group">
              <label htmlFor="admin-password">Password</label>
              <input
                id="admin-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
              />
            </div>

            {error && (
              <p style={{ color: "var(--ttRed)", marginBottom: "0.75rem" }}>
                {error}
              </p>
            )}

            <button
              type="submit"
              className="ul-btn"
              disabled={submitting}
              style={{ width: "100%", justifyContent: "center" }}
            >
              {submitting ? "Signing in…" : "Sign In"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
