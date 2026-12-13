"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { admin, type EventItem } from "@/utils/api";
import { formatShortDate } from "@/utils/format";
import RegistrationsTable from "./registrationsTable";
import PopupVendorsManager from "./popupVendorsManager";

/**
 * One event's registrants. A pop-up market splits them into Guests and
 * Vendors; the Vendors tab is the full vendor manager, so vendors can be
 * reviewed (every answer and uploaded file) and selected from here.
 */
export default function EventRegistrants({
  slug,
  initialTab = "guests",
}: {
  slug: string;
  initialTab?: "guests" | "vendors";
}) {
  const [event, setEvent] = useState<EventItem | null>(null);
  const [tab, setTab] = useState(initialTab);

  useEffect(() => {
    admin.events.show(slug).then((res) => setEvent(res.data)).catch(() => {});
  }, [slug]);

  const popup = event?.event_type === "popup";
  const showing = popup ? tab : "guests";

  return (
    <>
      <div className="koje-reg-head">
        <Link href="/admin/registrations" className="koje-reg-back">
          <i className="bi bi-arrow-left" aria-hidden="true" /> All events
        </Link>
        <h1>{event?.title ?? "Registrations"}</h1>
        {event && (
          <span className="koje-reg-card-date">
            <i className="bi bi-calendar-event" aria-hidden="true" />{" "}
            {formatShortDate(event.starts_at)}
            {popup && " · Pop-up market"}
          </span>
        )}

        {popup && (
          <div className="koje-seg" role="tablist" aria-label="Registrants">
            <button
              type="button"
              role="tab"
              aria-selected={showing === "guests"}
              className={showing === "guests" ? "is-on" : ""}
              onClick={() => setTab("guests")}
            >
              <i className="bi bi-person-check" aria-hidden="true" /> Guests
              {event?.registrations_count !== undefined && ` (${event.registrations_count})`}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={showing === "vendors"}
              className={showing === "vendors" ? "is-on" : ""}
              onClick={() => setTab("vendors")}
            >
              <i className="bi bi-shop" aria-hidden="true" /> Vendors
            </button>
          </div>
        )}
      </div>

      {showing === "guests" ? (
        <RegistrationsTable slug={slug} title="Guests" />
      ) : (
        <PopupVendorsManager slug={slug} />
      )}
    </>
  );
}
