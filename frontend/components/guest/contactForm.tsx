"use client";

import { useState } from "react";
import { api, ApiError } from "@/utils/api";
import { successAlert } from "@/utils/alert";

/**
 * Contact form matching the vanilla theme markup. Submits to the API's
 * /contact endpoint, which stores the message and emails the sender an ack.
 */
export default function ContactForm() {
  const [form, setForm] = useState({
    name: "",
    email: "",
    subject: "",
    message: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const update =
    (field: keyof typeof form) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await api("/contact", {
        method: "POST",
        body: {
          name: form.name,
          email: form.email,
          subject: form.subject || undefined,
          message: form.message,
        },
      });
      setForm({ name: "", email: "", subject: "", message: "" });
      successAlert(
        "Message sent! 🎉",
        "Thanks for reaching out — we'll be in touch shortly."
      );
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.firstError() ?? err.message
          : "Could not send your message. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="ul-inner-contact-container">
      <form onSubmit={handleSubmit} className="ul-contact-form ul-form">
        {/* Explicit per-field widths. `row-cols-lg-2` would force EVERY child
            to half-width, including the col-12 subject and message fields. */}
        <div className="row ul-bs-row">
          <div className="col-md-6">
            <div className="form-group">
              <input
                type="text"
                required
                value={form.name}
                onChange={update("name")}
                placeholder="Your Name"
              />
            </div>
          </div>
          <div className="col-md-6">
            <div className="form-group">
              <input
                type="email"
                required
                value={form.email}
                onChange={update("email")}
                placeholder="Email Address"
              />
            </div>
          </div>
          <div className="col-12">
            <div className="form-group">
              <input
                type="text"
                value={form.subject}
                onChange={update("subject")}
                placeholder="Subject"
              />
            </div>
          </div>
          <div className="col-12">
            <div className="form-group">
              <textarea
                required
                value={form.message}
                onChange={update("message")}
                placeholder="Type your message"
              />
            </div>
          </div>
          <div className="col-12">
            {error && (
              <p style={{ color: "var(--ttRed)", marginBottom: "1rem" }}>
                {error}
              </p>
            )}
            <button type="submit" className="ul-btn" disabled={submitting}>
              <i className="flaticon-fast-forward-double-right-arrows-symbol" />{" "}
              {submitting ? "Sending…" : "Get in Touch"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
