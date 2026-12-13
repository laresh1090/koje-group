"use client";

import { useEffect, useState } from "react";
import { admin, ApiError } from "@/utils/api";

/**
 * Fetches the campaign body rendered inside the real branded email shell and
 * shows it in an isolated iframe (so the email's styles never leak into admin).
 */
export default function CampaignPreviewModal({
  subject,
  body,
  onClose,
}: {
  subject: string;
  body: string;
  onClose: () => void;
}) {
  const [html, setHtml] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    admin.campaigns
      .preview(subject || "(no subject)", body || "<p></p>")
      .then((h) => active && setHtml(h))
      .catch((err) =>
        active &&
        setError(
          err instanceof ApiError
            ? (err.firstError() ?? err.message)
            : "Could not render preview."
        )
      );
    return () => {
      active = false;
    };
  }, [subject, body]);

  return (
    <div className="koje-gallery-overlay" onClick={onClose}>
      <div
        className="koje-preview-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="ul-admin-header">
          <h1 style={{ fontSize: "1.2rem" }}>Email Preview</h1>
          <button
            type="button"
            className="ul-btn ul-btn--sm ul-btn--outline"
            onClick={onClose}
          >
            Close
          </button>
        </div>

        {error ? (
          <p style={{ color: "var(--ttRed)" }}>{error}</p>
        ) : html === null ? (
          <p>Rendering preview…</p>
        ) : (
          <iframe
            title="Email preview"
            srcDoc={html}
            className="koje-preview-frame"
          />
        )}
      </div>
    </div>
  );
}
