"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";

/**
 * The drill-down behind a dashboard tile.
 *
 * A tile that navigates straight to a list answers "how many" and then makes
 * you go looking for "which ones". This sits in between: the number, the
 * breakdown behind it, and a way through to the exact slice you clicked —
 * not just the page that contains it.
 *
 * Every row is a link with its own filtered destination, so "7 awaiting review"
 * can offer "3 corner stalls, 4 standard" and each half goes somewhere real.
 *
 * Presentation only. It receives rows already assembled by the dashboard,
 * which has the data — a modal that fetches its own would double every
 * endpoint the dashboard already called.
 */

export type StatDetailRow = {
  label: string;
  value: string | number;
  href?: string;
  /** Dimmed and unlinked. For a row that is genuinely zero. */
  muted?: boolean;
  note?: string;
};

export type StatDetail = {
  title: string;
  value: string | number;
  /** One sentence on what the number counts, and what it excludes. */
  description?: string;
  rows: StatDetailRow[];
  /** The full list this tile summarises. */
  href: string;
  hrefLabel: string;
  icon: string;
  tone?: string;
};

export default function StatDetailModal({
  detail,
  onClose,
}: {
  detail: StatDetail | null;
  onClose: () => void;
}) {
  const panel = useRef<HTMLDivElement>(null);

  // Escape closes. A dialog with no keyboard exit is a trap for anyone not
  // using a mouse, and this one opens from a keyboard-reachable tile.
  useEffect(() => {
    if (!detail) return;

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };

    window.addEventListener("keydown", onKey);

    // Stop the page behind from scrolling under the overlay.
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [detail, onClose]);

  // Focus the panel on open so the screen reader announces the dialog and the
  // next Tab lands inside it rather than back at the top of the page.
  useEffect(() => {
    if (detail) panel.current?.focus();
  }, [detail]);

  if (!detail) return null;

  return (
    <div
      className="koje-modal-backdrop"
      role="presentation"
      onClick={(e) => {
        // Only a click on the backdrop itself, never one bubbling from inside.
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panel}
        className="koje-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="koje-modal-title"
        tabIndex={-1}
      >
        <header className="koje-modal-head">
          <span className={`koje-stat-icon ${detail.tone ?? ""}`} aria-hidden="true">
            <i className={`bi ${detail.icon}`} />
          </span>

          <div className="koje-modal-headings">
            <h2 id="koje-modal-title">{detail.title}</h2>
            <p className="koje-modal-value">{detail.value}</p>
          </div>

          <button
            type="button"
            className="koje-modal-close"
            onClick={onClose}
            aria-label="Close"
          >
            <i className="bi bi-x-lg" aria-hidden="true" />
          </button>
        </header>

        {detail.description && (
          <p className="koje-modal-desc">{detail.description}</p>
        )}

        <div className="koje-modal-rows">
          {detail.rows.length === 0 ? (
            <p className="koje-modal-empty">Nothing to break down yet.</p>
          ) : (
            detail.rows.map((row) =>
              row.href && !row.muted ? (
                <Link
                  key={row.label}
                  href={row.href}
                  className="koje-modal-row"
                  onClick={onClose}
                >
                  <span className="koje-modal-row-label">
                    {row.label}
                    {row.note && (
                      <span className="koje-modal-row-note">{row.note}</span>
                    )}
                  </span>
                  <span className="koje-modal-row-value">
                    {row.value}
                    <i className="bi bi-chevron-right" aria-hidden="true" />
                  </span>
                </Link>
              ) : (
                <div
                  key={row.label}
                  className="koje-modal-row is-muted"
                  aria-disabled="true"
                >
                  <span className="koje-modal-row-label">
                    {row.label}
                    {row.note && (
                      <span className="koje-modal-row-note">{row.note}</span>
                    )}
                  </span>
                  <span className="koje-modal-row-value">{row.value}</span>
                </div>
              )
            )
          )}
        </div>

        <footer className="koje-modal-foot">
          <Link href={detail.href} className="ul-btn ul-btn--sm" onClick={onClose}>
            {detail.hrefLabel}
          </Link>
          <button
            type="button"
            className="ul-btn ul-btn--sm ul-btn--outline"
            onClick={onClose}
          >
            Close
          </button>
        </footer>
      </div>
    </div>
  );
}
