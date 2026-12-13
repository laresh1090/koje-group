"use client";

import { useState } from "react";
import { api, ApiError } from "@/utils/api";
import { successToast } from "@/utils/alert";

export default function NewsletterForm() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">(
    "idle"
  );
  const [message, setMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus("loading");
    setMessage(null);
    try {
      const res = await api<{ message: string }>("/newsletter/subscribe", {
        method: "POST",
        body: { email },
      });
      setStatus("success");
      setMessage(null);
      setEmail("");
      successToast(res.message || "You're subscribed to our newsletter!");
    } catch (err) {
      setStatus("error");
      setMessage(
        err instanceof ApiError
          ? err.firstError() ?? err.message
          : "Subscription failed. Please try again."
      );
    }
  };

  return (
    <form onSubmit={handleSubmit} className="ul-nwsltr-form">
      <div className="top">
        <input
          type="email"
          name="email"
          id="nwsltr-email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Join our Newsletter"
          className="ul-nwsltr-input"
          disabled={status === "loading"}
        />
        <button type="submit" disabled={status === "loading"} aria-label="Subscribe">
          <i className="flaticon-next"></i>
        </button>
      </div>
      {message && (
        <p
          style={{
            marginTop: 8,
            fontSize: "0.85rem",
            color: status === "success" ? "#7ee0a0" : "#ff9b9b",
          }}
        >
          {message}
        </p>
      )}
    </form>
  );
}
