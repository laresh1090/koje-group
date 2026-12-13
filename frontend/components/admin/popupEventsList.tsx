"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { admin, type EventItem } from "@/utils/api";
import { formatShortDate } from "@/utils/format";

type Row = {
  event: EventItem;
  applied: number;
  selected: number;
  paid: number;
};

/**
 * Every pop-up market, with how many vendors registered, how many are
 * selected and how many have paid. Each opens that event's vendor manager,
 * where vendors are selected and their fees set.
 */
export default function PopupEventsList() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    admin.events
      .list(1, "popup")
      .then((res) => {
        // The counts come with the list — one request, however many markets.
        const withCounts = res.data.map((event) => ({
          event,
          applied: event.popup_vendor_applications_count ?? 0,
          selected: event.selected_vendors_count ?? 0,
          paid: event.paid_vendors_count ?? 0,
        }));
        if (active) setRows(withCounts);
      })
      .catch(() => active && setError("Could not load pop-up events."));
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="ul-admin-card">
      <div className="ul-admin-header">
        <h1>Pop-up Vendors</h1>
        <Link href="/admin/events/new" className="ul-btn ul-btn--sm">
          <i className="bi bi-plus-lg" /> New pop-up event
        </Link>
      </div>

      <p className="ul-admin-note">
        Vendors who registered for each pop-up market. Open an event to see
        every registration, select vendors, set their fee and track payment.
      </p>

      {error && <div className="alert alert-danger">{error}</div>}
      {!rows && !error && <p>Loading…</p>}
      {rows && rows.length === 0 && <p>No pop-up events yet.</p>}

      {rows && rows.length > 0 && (
        <div className="table-responsive">
          <table className="table align-middle">
            <thead>
              <tr>
                <th>Event</th>
                <th>Date</th>
                <th className="text-center">Registered</th>
                <th className="text-center">Selected</th>
                <th className="text-center">Paid</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map(({ event, applied, selected, paid }) => (
                <tr key={event.slug}>
                  <td>
                    <strong>{event.title}</strong>
                    {!event.is_published && (
                      <span className="badge bg-secondary ms-2">Draft</span>
                    )}
                  </td>
                  <td>{formatShortDate(event.starts_at)}</td>
                  <td className="text-center">{applied}</td>
                  <td className="text-center">{selected}</td>
                  <td className="text-center">
                    {paid} / {selected}
                  </td>
                  <td className="text-end">
                    <Link
                      href={`/admin/events/${event.slug}/popup-vendors`}
                      className="ul-btn ul-btn--sm"
                    >
                      <i className="bi bi-people" /> Manage vendors
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
