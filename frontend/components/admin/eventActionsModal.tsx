"use client";

import { useState } from "react";
import Link from "next/link";
import { admin, type EventItem } from "@/utils/api";
import { successToast } from "@/utils/alert";
import { formatShortDate } from "@/utils/format";
import Modal from "./modal";

/**
 * Everything you can do to one event, in one place.
 *
 * The row used to carry four buttons. At five columns that made the actions
 * wider than the data, and every row repeated the same four words — the eye
 * has to skip past them to read the event. Worse, "Delete" sat one careless
 * click from "Edit" on every row of the table.
 *
 * So the row became scannable and the actions moved here, where each one gets
 * a line saying what it does, and Delete is separated below a rule with a real
 * confirmation instead of a browser prompt.
 */

export default function EventActionsModal({
  event,
  onClose,
  onDeleted,
}: {
  event: EventItem | null;
  onClose: () => void;
  onDeleted: (slug: string) => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!event) return null;

  const close = () => {
    // Reset, or reopening another event inherits this one's armed delete.
    setConfirming(false);
    setError(null);
    onClose();
  };

  const remove = async () => {
    setDeleting(true);
    setError(null);
    try {
      await admin.events.remove(event.slug);
      onDeleted(event.slug);
      close();
      successToast("Event deleted");
    } catch {
      setError("We could not delete that event. It may already be gone.");
      setDeleting(false);
    }
  };

  const actions = [
    ...(event.event_type === "popup"
      ? [
          {
            href: `/admin/events/${event.slug}/popup-vendors`,
            icon: "bi-shop-window",
            label: "Pop-up vendors",
            note: "Select vendors, set their fees, see who has paid.",
          },
        ]
      : []),
    {
      href: `/admin/events/${event.slug}/command-centre`,
      icon: "bi-speedometer2",
      label: "Overview",
      note: "Vendors, stalls, money and check-in for this edition.",
    },
    {
      href: `/admin/events/${event.slug}/registrations`,
      icon: "bi-people",
      label: "Registrants",
      note: `${event.registrations_count ?? 0} signed up. Export as a spreadsheet.`,
    },
    {
      href: `/admin/events/${event.slug}/forms`,
      icon: "bi-ui-checks",
      label: "Registration forms",
      note: "Build this event's own guest and vendor questions.",
    },
    {
      href: `/admin/events/${event.slug}/edit`,
      icon: "bi-pencil-square",
      label: "Edit event",
      note: "Details, dates, capacity, forms and vendor settings.",
    },
    {
      href: `/admin/events/${event.slug}/stall-types`,
      icon: "bi-shop",
      label: "Stall types",
      note: "The tiers that set each vendor's fee.",
    },
    {
      href: `/admin/events/${event.slug}/vendor-kit`,
      icon: "bi-images",
      label: "Vendor kit",
      note: "Marketing files, event guide and the agreement.",
    },
    {
      href: `/admin/events/${event.slug}/check-in`,
      icon: "bi-qr-code-scan",
      label: "Check-in",
      note: "Vendors, guests and volunteers, on the day.",
    },
  ];

  return (
    <Modal
      open
      onClose={close}
      eyebrow={`${event.is_published ? "Published" : "Draft"}${
        event.event_type === "popup" ? " · Pop-up market" : ""
      }`}
      title={event.title}
      size="md"
    >
      <p className="koje-dialog-meta">
        {formatShortDate(event.starts_at)} · /events/{event.slug}
      </p>

      {error && (
        <div className="alert alert-danger" role="alert">
          {error}
        </div>
      )}

      <div className="koje-actionlist">
        {actions.map((a) => (
          <Link
            key={a.href}
            href={a.href}
            className="koje-actionlist-item"
            onClick={close}
          >
            <span className="koje-actionlist-icon" aria-hidden="true">
              <i className={`bi ${a.icon}`} />
            </span>
            <span className="koje-actionlist-text">
              <span className="koje-actionlist-label">{a.label}</span>
              <span className="koje-actionlist-note">{a.note}</span>
            </span>
            <i className="bi bi-chevron-right" aria-hidden="true" />
          </Link>
        ))}

        {/* Below a rule, and never one click from Edit. */}
        {event.is_published && (
          <a
            href={`/events/${event.slug}`}
            target="_blank"
            rel="noopener"
            className="koje-actionlist-item"
          >
            <span className="koje-actionlist-icon" aria-hidden="true">
              <i className="bi bi-box-arrow-up-right" />
            </span>
            <span className="koje-actionlist-text">
              <span className="koje-actionlist-label">View public page</span>
              <span className="koje-actionlist-note">
                Opens in a new tab, exactly as a guest sees it.
              </span>
            </span>
          </a>
        )}
      </div>

      <div className="koje-danger-zone">
        {!confirming ? (
          <button
            type="button"
            className="ul-btn ul-btn--sm ul-btn--danger"
            onClick={() => setConfirming(true)}
          >
            Delete this event
          </button>
        ) : (
          <>
            <p className="koje-danger-note">
              This cannot be undone.{" "}
              {(event.registrations_count ?? 0) > 0 && (
                <strong>
                  {event.registrations_count} registration
                  {event.registrations_count === 1 ? "" : "s"} will go with it.
                </strong>
              )}
            </p>
            <div className="d-flex gap-2 flex-wrap">
              <button
                type="button"
                className="ul-btn ul-btn--sm ul-btn--danger"
                disabled={deleting}
                onClick={remove}
              >
                {deleting ? "Deleting…" : "Yes, delete it"}
              </button>
              <button
                type="button"
                className="ul-btn ul-btn--sm ul-btn--outline"
                disabled={deleting}
                onClick={() => setConfirming(false)}
              >
                Keep it
              </button>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
