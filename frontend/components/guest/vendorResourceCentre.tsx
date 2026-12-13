"use client";

import { useState } from "react";
import { ApiError, vendorExtras, type VendorResource } from "@/utils/api";

/**
 * The marketing kit.
 *
 * Locked resources are rendered VISIBLY and greyed, with the reason stated.
 * Hiding them makes a vendor think the feature is broken; showing them makes it
 * clear what paying unlocks. The backend withholds the URL either way — this is
 * presentation, not protection.
 */

const KIND_ICON: Record<string, string> = {
  flyer: "bi-file-earmark-image",
  story_template: "bi-phone",
  whatsapp: "bi-whatsapp",
  video: "bi-play-btn",
  logo: "bi-award",
  caption_pack: "bi-chat-quote",
  guide: "bi-book",
  other: "bi-file-earmark",
};

const KIND_LABEL: Record<string, string> = {
  flyer: "Flyer",
  story_template: "Story template",
  whatsapp: "WhatsApp",
  video: "Video",
  logo: "Logo",
  caption_pack: "Captions",
  guide: "Guide",
  other: "File",
};

function fileSize(bytes: number | null): string {
  if (!bytes) return "";
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export default function VendorResourceCentre({
  applicationId,
  resources,
  unlocked,
}: {
  applicationId: number;
  resources: VendorResource[];
  unlocked: boolean;
}) {
  const [busy, setBusy] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [taken, setTaken] = useState<number[]>([]);

  if (resources.length === 0) {
    return (
      <div className="ul-vendor-card">
        <p className="mb-0 ul-vendor-due">
          The marketing kit for this edition is not ready yet. We will email you
          when it is.
        </p>
      </div>
    );
  }

  /**
   * Record the download, then open the file.
   *
   * Two steps rather than a plain link because the checklist item "marketing kit
   * collected" is the one fact that cannot be derived from application state —
   * a direct link would leave it permanently unticked.
   */
  const take = async (resource: VendorResource) => {
    setBusy(resource.id);
    setError(null);

    try {
      const res = await vendorExtras.download(applicationId, resource.id);
      setTaken((t) => [...t, resource.id]);

      if (res.data.url) {
        window.open(res.data.url, "_blank", "noopener,noreferrer");
      }
    } catch (e) {
      setError(
        e instanceof ApiError ? e.message : "We could not open that file."
      );
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      {error && <div className="alert alert-danger">{error}</div>}

      {!unlocked && (
        <div className="alert alert-secondary" role="status">
          Your marketing kit unlocks as soon as your participation fee is
          confirmed. Everything below is waiting for you.
        </div>
      )}

      <div className="row row-cols-md-2 row-cols-1 ul-bs-row gy-3">
        {resources.map((r) => (
          <div className="col" key={r.id}>
            <div
              className={
                "ul-vendor-card h-100" + (r.unlocked ? "" : " ul-vendor-locked")
              }
            >
              <div className="d-flex align-items-start gap-3">
                <i
                  className={`bi ${KIND_ICON[r.kind] ?? KIND_ICON.other} ul-brand-icon`}
                  aria-hidden="true"
                />

                <div className="flex-grow-1">
                  <span className="ul-vendor-due">
                    {KIND_LABEL[r.kind] ?? "File"}
                    {r.size ? ` · ${fileSize(r.size)}` : ""}
                  </span>

                  <h4 className="ul-service-title mb-1">{r.title}</h4>

                  {r.description && (
                    <p className="ul-service-descr mb-2">{r.description}</p>
                  )}

                  {r.unlocked ? (
                    <button
                      type="button"
                      className="ul-btn ul-btn--sm"
                      disabled={busy === r.id}
                      onClick={() => take(r)}
                    >
                      {busy === r.id
                        ? "Opening…"
                        : taken.includes(r.id)
                          ? "Open again"
                          : "Download"}
                    </button>
                  ) : (
                    <span className="ul-vendor-lock-reason">
                      Unlocks when your payment is confirmed
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
