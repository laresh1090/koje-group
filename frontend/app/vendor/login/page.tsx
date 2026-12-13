"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/components/providers/authProvider";
import { ApiError, auth as authApi } from "@/utils/api";

/**
 * Sign in, or create an account, as a vendor.
 *
 * Separate from /admin/login for one reason: that page refuses any account
 * whose role is not admin, which is right for a staff door and wrong for
 * everyone else. A vendor arriving there is told they lack admin access, which
 * is true and useless.
 *
 * There is NO vendor role. Being a vendor is not a role — one person can be a
 * vendor, a donor and an attendee at once, exactly as VendorGuard describes. So
 * this page checks nothing beyond "are you signed in"; which businesses you own
 * is a per-record question the API answers.
 *
 * Sign-in and sign-up share the page because a vendor following a link from an
 * event has no idea whether they already have an account — they registered for
 * something last year and forgot. One toggle beats two dead ends.
 */

function VendorAuth() {
  const { user, loading, login, adopt } = useAuth();
  const router = useRouter();
  const params = useSearchParams();

  // Where to land afterwards. VendorGuard sets this when it bounces someone
  // out of a page they asked for, so applying does not dump them on a
  // generic dashboard having lost the event they clicked.
  const next = params.get("next") ?? "/vendor";

  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Already signed in? Nothing to do here.
  useEffect(() => {
    if (!loading && user) router.replace(next);
  }, [loading, user, router, next]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      if (mode === "login") {
        await login(email, password);
      } else {
        const { user: u, token } = await authApi.register({
          name,
          email,
          password,
          password_confirmation: confirm,
        });
        adopt(u, token);
      }

      router.replace(next);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? (err.firstError() ?? err.message)
          : "That did not work. Please try again."
      );
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="ul-admin-login">
        <div className="ul-admin-card">
          <p>Loading…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="ul-admin-login">
      <div className="ul-admin-card">
        <h1
          className="ul-section-title"
          style={{ fontSize: "clamp(22px,2.4vw,30px)", marginBottom: "0.5rem" }}
        >
          {mode === "login" ? "Vendor sign in" : "Create a vendor account"}
        </h1>

        <p style={{ color: "#666", marginBottom: "1.5rem" }}>
          {mode === "login"
            ? "Sign in to apply for a market, track your application and get your stall details."
            : "One account covers every market you apply to, this year and next."}
        </p>

        <form onSubmit={submit} className="ul-admin-form">
          {mode === "register" && (
            <div className="form-group">
              <label htmlFor="vendor-name">Your name</label>
              <input
                id="vendor-name"
                type="text"
                required
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Bisi Adeyemi"
              />
              {/* The person, not the business. Business details come later, on
                  the profile — one person may run more than one. */}
              <small style={{ color: "#666" }}>
                Your own name. You will add your business next.
              </small>
            </div>
          )}

          <div className="form-group">
            <label htmlFor="vendor-email">Email</label>
            <input
              id="vendor-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@yourbusiness.com"
            />
          </div>

          <div className="form-group">
            <label htmlFor="vendor-password">Password</label>
            <input
              id="vendor-password"
              type="password"
              required
              autoComplete={
                mode === "login" ? "current-password" : "new-password"
              }
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
            />
          </div>

          {mode === "register" && (
            <div className="form-group">
              <label htmlFor="vendor-confirm">Confirm password</label>
              <input
                id="vendor-confirm"
                type="password"
                required
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                placeholder="••••••••"
              />
            </div>
          )}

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
            {submitting
              ? "Please wait…"
              : mode === "login"
                ? "Sign in"
                : "Create account"}
          </button>
        </form>

        <p style={{ marginTop: "1.25rem", marginBottom: 0, color: "#666" }}>
          {mode === "login" ? "New here? " : "Already have an account? "}
          <button
            type="button"
            className="ul-link-button"
            onClick={() => {
              setMode(mode === "login" ? "register" : "login");
              setError(null);
            }}
          >
            {mode === "login" ? "Create an account" : "Sign in instead"}
          </button>
        </p>

        <p style={{ marginTop: "0.75rem", marginBottom: 0 }}>
          <Link href="/vendors" style={{ color: "#666" }}>
            ← Back to vendor information
          </Link>
        </p>
      </div>
    </div>
  );
}

/**
 * useSearchParams needs a Suspense boundary, or the whole route opts out of
 * static rendering and the build warns.
 */
export default function VendorLoginPage() {
  return (
    <Suspense
      fallback={
        <div className="ul-admin-login">
          <div className="ul-admin-card">
            <p>Loading…</p>
          </div>
        </div>
      }
    >
      <VendorAuth />
    </Suspense>
  );
}
