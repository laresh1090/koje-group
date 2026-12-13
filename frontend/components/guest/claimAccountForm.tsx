"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ApiError, claimSupporterAccount } from "@/utils/api";
import { successAlert } from "@/utils/alert";
import { useAuth } from "@/components/providers/authProvider";

/**
 * Turns a signed invite link into a real account.
 *
 * The whole query string is forwarded to the API untouched — it carries the
 * signature, which is what proves the invitee controls the address. Rebuilding
 * or reordering it would invalidate the signature.
 */
export default function ClaimAccountForm() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { adopt } = useAuth();

  const email = searchParams.get("email") ?? "";

  const [form, setForm] = useState({
    name: "",
    password: "",
    password_confirmation: "",
  });
  const [status, setStatus] = useState<"idle" | "submitting">("idle");
  const [error, setError] = useState<string | null>(null);

  const update =
    (field: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
      setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus("submitting");
    setError(null);

    try {
      const result = await claimSupporterAccount(searchParams.toString(), form);

      // Everything this address already did is now attached to the account.
      const linkedCount = Object.values(result.linked ?? {}).reduce(
        (sum, n) => sum + n,
        0
      );

      // The claim response already carries the session, so no extra login call.
      adopt(result.user, result.token);

      await successAlert(
        "Welcome aboard! 🎉",
        linkedCount > 0
          ? `Your account is ready, and we've linked ${linkedCount} of your previous ${
              linkedCount === 1 ? "activity" : "activities"
            } with us.`
          : "Your account is ready."
      );

      router.push("/");
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.firstError() ?? err.message
          : "Something went wrong. Please try again."
      );
      setStatus("idle");
    }
  };

  if (!email) {
    return (
      <div className="ul-sform-done text-center">
        <h3>This link looks incomplete</h3>
        <p>
          Please open the link exactly as it appears in your invitation email.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="ul-sform">
      <div className="form-group">
        <label htmlFor="claim-email">Email address</label>
        {/* Fixed: the signature is bound to this address. */}
        <input id="claim-email" type="email" value={email} readOnly disabled />
      </div>

      <div className="form-group">
        <label htmlFor="claim-name">Full name *</label>
        <input
          id="claim-name"
          type="text"
          required
          value={form.name}
          onChange={update("name")}
        />
      </div>

      <div className="form-group">
        <label htmlFor="claim-password">Password *</label>
        <input
          id="claim-password"
          type="password"
          required
          minLength={8}
          value={form.password}
          onChange={update("password")}
          placeholder="At least 8 characters"
        />
      </div>

      <div className="form-group">
        <label htmlFor="claim-confirm">Confirm password *</label>
        <input
          id="claim-confirm"
          type="password"
          required
          minLength={8}
          value={form.password_confirmation}
          onChange={update("password_confirmation")}
        />
      </div>

      {error && (
        <p style={{ color: "var(--ttRed)", marginBottom: "1rem" }}>{error}</p>
      )}

      <button type="submit" className="ul-btn" disabled={status === "submitting"}>
        <i className="flaticon-fast-forward-double-right-arrows-symbol" />
        {status === "submitting" ? "Creating…" : "Create my account"}
      </button>
    </form>
  );
}
