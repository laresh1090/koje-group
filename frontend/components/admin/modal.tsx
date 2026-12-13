"use client";

import { useEffect, useRef } from "react";

/**
 * The dialog every admin surface uses.
 *
 * Generalised out of the dashboard's stat drill-down, because a second dialog
 * with its own overlay, its own escape handling and its own scroll lock is how
 * a product ends up with three that behave differently.
 *
 * What it guarantees, so callers never have to think about it:
 *
 *  - Escape closes it, and the page behind cannot scroll while it is open;
 *  - focus moves into the panel on open and returns to whatever opened it on
 *    close, so a keyboard user is not dumped back at the top of the page;
 *  - a click on the backdrop closes, a click inside never does.
 *
 * Deliberately NOT a focus trap. A real trap needs to enumerate every tabbable
 * descendant and keep doing it as the content changes; done badly it locks
 * people in worse than not having one. Returning focus covers the common case
 * honestly.
 */

export default function Modal({
  open,
  onClose,
  title,
  /** Small tracked label above the title — what kind of thing this is. */
  eyebrow,
  /** Pinned under the body, outside the scroll area. */
  footer,
  size = "md",
  dismissible = true,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  eyebrow?: string;
  footer?: React.ReactNode;
  size?: "sm" | "md" | "lg";
  /** false: a backdrop click or Escape does not close it — for dialogs
   *  holding unsaved work. The close button still does. */
  dismissible?: boolean;
  children: React.ReactNode;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;

    // Remember what had focus so it can be handed back on close.
    opener.current = document.activeElement as HTMLElement | null;

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && dismissible) onClose();
    };
    window.addEventListener("keydown", onKey);

    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
      opener.current?.focus?.();
    };
  }, [open, onClose, dismissible]);

  useEffect(() => {
    if (open) panel.current?.focus();
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="koje-modal-backdrop"
      role="presentation"
      onClick={(e) => {
        if (dismissible && e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panel}
        className={`koje-modal koje-modal--${size}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="koje-dialog-title"
        tabIndex={-1}
      >
        <header className="koje-dialog-head">
          <div>
            {eyebrow && <span className="koje-dialog-eyebrow">{eyebrow}</span>}
            <h2 id="koje-dialog-title" className="koje-dialog-title">
              {title}
            </h2>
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

        <div className="koje-dialog-body">{children}</div>

        {footer && <footer className="koje-dialog-foot">{footer}</footer>}
      </div>
    </div>
  );
}
