"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ApiError,
  adminCommandCentre,
  type EventOverview,
} from "@/utils/api";
import { formatFee } from "@/utils/vendorStatus";
import StatTile, { StatGrid } from "./statTile";

/**
 * One edition at a glance.
 *
 * EVERY NUMBER LINKS SOMEWHERE. A count with no way to see what it counts is a
 * dead end — an admin reading "Payment pending: 7" needs those seven, not a
 * figure to go hunting for.
 */

export default function EventCommandCentre({ eventSlug }: { eventSlug: string }) {
  const [data, setData] = useState<EventOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await adminCommandCentre.overview(eventSlug);
      setData(res.data);
      setError(null);
    } catch (e) {
      setError(
        e instanceof ApiError ? e.message : "We could not load this overview."
      );
    } finally {
      setLoading(false);
    }
  }, [eventSlug]);

  useEffect(() => {
    const timer = setTimeout(load, 0);
    return () => clearTimeout(timer);
  }, [load]);

  if (loading) return <p>Loading…</p>;

  if (error || !data) {
    return <div className="alert alert-danger">{error ?? "Not available."}</div>;
  }

  const v = data.vendors;
  const applications = (status?: string) =>
    `/admin/vendor-applications?event_id=${data.event.id}${status ? `&status=${status}` : ""}`;

  return (
    <>
      <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-1">
        <h1 className="ul-admin-title mb-0">{data.event.title}</h1>
        <div className="d-flex flex-wrap gap-2">
          <Link
            href={`/admin/events/${eventSlug}/check-in`}
            className="ul-btn ul-btn--sm"
          >
            Check-in
          </Link>
          <Link
            href={`/admin/events/${eventSlug}/vendor-kit`}
            className="ul-btn ul-btn--sm ul-btn--outline"
          >
            Vendor kit
          </Link>
          <Link
            href={`/admin/events/${eventSlug}/stall-types`}
            className="ul-btn ul-btn--sm ul-btn--outline"
          >
            Stall types
          </Link>
        </div>
      </div>

      <p className="text-muted">
        {data.event.starts_at
          ? new Date(data.event.starts_at).toLocaleDateString(undefined, {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
            })
          : "No date set"}
        {" · "}
        {data.event.accepts_vendor_applications
          ? "Vendor applications open"
          : "Vendor applications closed"}
      </p>

      <h2 className="ul-admin-subtitle mt-4">Vendors</h2>

      <StatGrid>
        <StatTile
          label="Applications"
          value={v.total}
          href={applications()}
          icon="bi-file-earmark-text"
          tone="brand"
        />
        <StatTile
          label="To review"
          value={v.submitted}
          href={applications("submitted")}
          icon="bi-inbox"
          tone={v.submitted > 0 ? "warn" : "neutral"}
          note={v.submitted > 0 ? "Needs a decision" : undefined}
        />
        <StatTile
          label="Accepted"
          value={v.accepted}
          href={applications("accepted")}
          icon="bi-check-circle"
          tone="good"
        />
        <StatTile
          label="Payment due"
          value={v.awaiting_payment}
          href={applications("awaiting_payment")}
          icon="bi-clock-history"
          tone={v.awaiting_payment > 0 ? "warn" : "neutral"}
          note={v.awaiting_payment > 0 ? "Chase before the deadline" : undefined}
        />
        <StatTile
          label="Paid"
          value={v.paid}
          href={applications("paid")}
          icon="bi-credit-card"
          tone="good"
        />
        <StatTile
          label="Waitlisted"
          value={v.waitlisted}
          href={applications("waitlisted")}
          icon="bi-list-ol"
          tone="neutral"
        />
        <StatTile
          label="Confirmed"
          value={v.confirmed}
          href={applications("confirmed")}
          icon="bi-patch-check"
          tone="good"
        />
        <StatTile
          label="Not selected"
          value={v.rejected}
          href={applications("rejected")}
          icon="bi-x-circle"
          tone="neutral"
        />
        <StatTile
          label="Expired"
          value={v.expired}
          href={applications("expired")}
          icon="bi-hourglass-bottom"
          tone="neutral"
        />
        <StatTile
          label="Returning"
          value={v.returning}
          href={`/admin/vendor-applications?event_id=${data.event.id}&is_returning=true`}
          icon="bi-arrow-repeat"
          tone="brand"
        />
      </StatGrid>

      <h2 className="ul-admin-subtitle">Stalls</h2>

      {data.stalls.length === 0 ? (
        <p className="text-muted">
          No stall types yet.{" "}
          <Link href={`/admin/events/${eventSlug}/stall-types`}>Add one</Link> —
          the tier is what sets each vendor&apos;s fee.
        </p>
      ) : (
        <div className="ul-admin-table-wrapper">
          <table className="ul-admin-table">
            <thead>
              <tr>
                <th>Stall type</th>
                <th>Price</th>
                <th>Taken</th>
                <th>Remaining</th>
              </tr>
            </thead>
            <tbody>
              {data.stalls.map((s) => (
                <tr key={s.id}>
                  <td>
                    {s.name}
                    {!s.is_active && (
                      <span className="badge bg-secondary ms-2">Off</span>
                    )}
                  </td>
                  <td>{formatFee(s.amount, s.currency)}</td>
                  <td>{s.taken}</td>
                  <td>
                    {s.remaining === null ? (
                      "Unlimited"
                    ) : s.remaining === 0 ? (
                      <span className="badge bg-danger">Full</span>
                    ) : (
                      s.remaining
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <h2 className="ul-admin-subtitle">Money</h2>

      <StatGrid>
        {Object.entries(data.money.payments).map(([currency, m]) => (
          <StatTile
            key={`pay-${currency}`}
            label={`Received (${currency})`}
            value={formatFee(m.received, currency)}
            icon="bi-credit-card"
            tone="good"
            note={`${m.count} payment${m.count === 1 ? "" : "s"}${
              m.pending > 0 ? ` · ${formatFee(m.pending, currency)} pending` : ""
            }`}
          />
        ))}

        {/* Pledges are labelled as pledges everywhere. Nobody has verified
            them, so they are never presented as revenue. */}
        {Object.entries(data.money.pledges).map(([currency, p]) => (
          <StatTile
            key={`pledge-${currency}`}
            label={`Pledged, unverified (${currency})`}
            value={formatFee(p.total, currency)}
            icon="bi-hourglass-split"
            tone="warn"
            note={`${p.count} pledge${p.count === 1 ? "" : "s"} · self-reported`}
          />
        ))}
      </StatGrid>

      {Object.keys(data.money.payments).length === 0 &&
        Object.keys(data.money.pledges).length === 0 && (
          <p className="text-muted">No money recorded yet.</p>
        )}

      <h2 className="ul-admin-subtitle">On the day</h2>

      <StatGrid>
        <StatTile
          label="Guests registered"
          value={
            data.guests.capacity
              ? `${data.guests.registered} / ${data.guests.capacity}`
              : data.guests.registered
          }
          href={`/admin/events/${eventSlug}/registrations`}
          icon="bi-people"
          tone="brand"
          note={data.guests.capacity ? "Against capacity" : undefined}
        />
        <StatTile
          label="Volunteers"
          value={data.volunteers.total}
          href="/admin/volunteers"
          icon="bi-person-raised-hand"
          tone="neutral"
        />
        <StatTile
          label="Checked in"
          value={data.check_ins.total}
          href={`/admin/events/${eventSlug}/check-in`}
          icon="bi-qr-code-scan"
          tone="good"
          note="Vendors, guests and volunteers"
        />
      </StatGrid>

    </>
  );
}
