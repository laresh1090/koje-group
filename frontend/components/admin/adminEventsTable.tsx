"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { admin, type EventItem } from "@/utils/api";
import { formatShortDate } from "@/utils/format";
import Pager from "./pager";
import EventActionsModal from "./eventActionsModal";

export default function AdminEventsTable() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadedPage, setLoadedPage] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [chosen, setChosen] = useState<EventItem | null>(null);

  useEffect(() => {
    let active = true;
    admin.events
      .list(page)
      .then((res) => {
        if (!active) return;
        setEvents(res.data);
        setLastPage(res.meta.last_page);
        setTotal(res.meta.total);
        setError(null);
        // Tracked separately from `page` so the pager can tell "showing this
        // page" from "still fetching it" without a synchronous setState.
        setLoadedPage(page);
      })
      .catch(() => active && setError("Failed to load events."))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [page]);

  /** True while the visible rows still belong to a different page. */
  const fetching = loading || loadedPage !== page;

  // Only the first load blanks the card. Paging keeps the table on screen so
  // the page doesn't collapse and jump under the admin on every click.
  if (loading && events.length === 0) return <p>Loading events…</p>;
  if (error && events.length === 0)
    return <p style={{ color: "var(--ttRed)" }}>{error}</p>;

  return (
    <div className="ul-admin-card">
      <div className="ul-admin-header">
        <h1>Events</h1>
        <Link href="/admin/events/new" className="ul-btn ul-btn--sm">
          + Create Event
        </Link>
      </div>

      {error && events.length > 0 && (
        <p style={{ color: "var(--ttRed)" }}>{error}</p>
      )}

      {events.length === 0 ? (
        <div className="ul-admin-empty">
          <div className="icon">
            <i className="bi bi-calendar-event" aria-hidden="true" />
          </div>
          <h3>No events yet</h3>
          <p>
            An event is the container for everything else — registrations,
            vendors, stalls and donations all hang off one.
          </p>
          <Link href="/admin/events/new" className="ul-btn ul-btn--sm">
            Create your first event
          </Link>
        </div>
      ) : (
        <div className="ul-admin-table-wrapper">
          <table className="ul-admin-table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Date</th>
                <th>Status</th>
                <th>Registrants</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {events.map((event) => (
                <tr
                  key={event.id}
                  className="koje-row-clickable"
                  onClick={() => setChosen(event)}
                  // A row is not focusable by default; without this the whole
                  // table is unreachable by keyboard.
                  tabIndex={0}
                  role="button"
                  aria-label={`Actions for ${event.title}`}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setChosen(event);
                    }
                  }}
                >
                  <td
                    data-label="Title"
                    className="ul-cell-tight"
                    title={event.title}
                  >
                    <strong>{event.title}</strong>
                    <br />
                    <small style={{ color: "#999" }}>/events/{event.slug}</small>
                  </td>
                  <td data-label="Date" className="ul-cell-muted">
                    {formatShortDate(event.starts_at)}
                  </td>
                  <td data-label="Status">
                    <span
                      className={`ul-badge ${
                        event.is_published ? "ul-badge--published" : "ul-badge--draft"
                      }`}
                    >
                      {event.is_published ? "Published" : "Draft"}
                    </span>
                  </td>
                  <td data-label="Registrants" className="ul-cell-muted">
                    {event.registrations_count ?? 0}
                  </td>
                  <td data-label="" className="text-end">
                    {/* One affordance per row. The row itself is the button —
                        this only shows where to click. */}
                    <i
                      className="bi bi-three-dots koje-row-more"
                      aria-hidden="true"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <EventActionsModal
        event={chosen}
        onClose={() => setChosen(null)}
        onDeleted={(slug) => {
          setEvents((prev) => prev.filter((e) => e.slug !== slug));
          setTotal((t) => Math.max(0, t - 1));
        }}
      />

      <Pager
        page={page}
        lastPage={lastPage}
        total={total}
        label="events"
        busy={fetching}
        onChange={setPage}
      />
    </div>
  );
}
