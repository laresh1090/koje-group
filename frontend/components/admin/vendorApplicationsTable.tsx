"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ApiError,
  adminVendors,
  events as eventsApi,
  type EventItem,
  type Paginated,
  type VendorApplication,
  type VendorApplicationStatus,
  type VendorStallType,
} from "@/utils/api";
import { formatFee, vendorStatusMeta } from "@/utils/vendorStatus";
import Pager from "./pager";
import VendorAcceptModal from "./vendorAcceptModal";

/**
 * The review console.
 *
 * This screen is why Phase 1 is worth building: reviewing 184 applications one
 * page-load at a time is the workflow it replaces. Selection plus a bulk action
 * bar is therefore not polish — if deciding on forty applications is slow here,
 * admin goes back to the spreadsheet and the platform becomes data entry.
 */

const STATUS_FILTERS: { value: string; label: string }[] = [
  { value: "", label: "All statuses" },
  { value: "submitted", label: "Submitted" },
  { value: "under_review", label: "Under review" },
  { value: "accepted", label: "Accepted" },
  { value: "awaiting_payment", label: "Payment due" },
  { value: "paid", label: "Paid" },
  { value: "confirmed", label: "Confirmed" },
  { value: "waitlisted", label: "Waitlisted" },
  { value: "rejected", label: "Not selected" },
  { value: "expired", label: "Expired" },
];

export default function VendorApplicationsTable() {
  const [page, setPage] = useState(1);
  const [eventId, setEventId] = useState<string>("");
  const [status, setStatus] = useState<string>("");
  const [search, setSearch] = useState("");
  const [returningOnly, setReturningOnly] = useState(false);

  const [data, setData] = useState<Paginated<VendorApplication> | null>(null);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [stallTypes, setStallTypes] = useState<VendorStallType[]>([]);
  const [selected, setSelected] = useState<number[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [accepting, setAccepting] = useState<VendorApplication[] | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminVendors.applications.list({
        page,
        event_id: eventId ? Number(eventId) : undefined,
        status: status || undefined,
        search: search || undefined,
        is_returning: returningOnly ? true : undefined,
      });
      setData(res);
      setError(null);
    } catch (e) {
      setError(
        e instanceof ApiError ? e.message : "We could not load applications."
      );
    } finally {
      setLoading(false);
    }
  }, [page, eventId, status, search, returningOnly]);

  // Deferred rather than called straight from the effect body: React 19 flags a
  // synchronous setState in an effect as a cascading render, and the same delay
  // debounces the search box so typing does not fire a request per keystroke.
  // Same shape as submissionsTable.
  useEffect(() => {
    const id = setTimeout(load, search ? 300 : 0);
    return () => clearTimeout(id);
  }, [load, search]);

  useEffect(() => {
    eventsApi
      .list()
      .then((res) => setEvents(res.data))
      .catch(() => undefined);
  }, []);

  // Tiers belong to one edition, so accepting into a tier only makes sense once
  // an event is chosen. Keyed by event so a stale list from the previously
  // selected event can never be offered — clearing state in the effect body
  // would be a cascading render, and this is more honest anyway.
  const [stallTypesFor, setStallTypesFor] = useState<string>("");

  useEffect(() => {
    const event = events.find((e) => String(e.id) === eventId);

    if (!eventId || !event) return;

    let cancelled = false;

    adminVendors.stallTypes
      .list(event.slug)
      .then((res) => {
        if (cancelled) return;
        setStallTypes(res.data);
        setStallTypesFor(eventId);
      })
      .catch(() => undefined);

    return () => {
      cancelled = true;
    };
  }, [eventId, events]);

  /** Only offer tiers that belong to the event currently filtered on. */
  const tiersForSelectedEvent = stallTypesFor === eventId ? stallTypes : [];

  const rows = data?.data ?? [];
  const allSelected = rows.length > 0 && selected.length === rows.length;

  const toggle = (id: number) =>
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const toggleAll = () =>
    setSelected(allSelected ? [] : rows.map((r) => r.id));

  /** Bulk decisions that need no tier — waitlist, reject, review. */
  const bulk = async (to: VendorApplicationStatus, note?: string) => {
    setNotice(null);
    try {
      const res = await adminVendors.applications.bulkTransition({
        ids: selected,
        to,
        note,
      });

      // Failures are reported per application rather than aborting the batch —
      // one full tier must not discard thirty-nine other decisions.
      setNotice(
        res.failed.length === 0
          ? `${res.succeeded.length} updated.`
          : `${res.succeeded.length} updated, ${res.failed.length} could not be: ${res.failed
              .map((f) => f.message)
              .filter((m, i, a) => a.indexOf(m) === i)
              .join("; ")}`
      );

      setSelected([]);
      load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "That bulk action failed.");
    }
  };

  return (
    <>
      {error && <div className="alert alert-danger">{error}</div>}
      {notice && <div className="alert alert-info">{notice}</div>}

      {/* Filters. One search box across business, contact and email — the admin
          knows who they are looking for, not which column it landed in. */}
      <div className="koje-toolbar">
        <select
          className="form-select"
          value={eventId}
          onChange={(e) => {
            setEventId(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All events</option>
          {events.map((e) => (
            <option key={e.id} value={e.id}>
              {e.title}
            </option>
          ))}
        </select>

        <select
          className="form-select"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
        >
          {STATUS_FILTERS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>

        <input
          type="search"
          className="form-control w-auto flex-grow-1"
          placeholder="Search business, contact or email"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
        />

        <div className="form-check d-flex align-items-center gap-2">
          <input
            className="form-check-input"
            type="checkbox"
            id="returning-only"
            checked={returningOnly}
            onChange={(e) => {
              setReturningOnly(e.target.checked);
              setPage(1);
            }}
          />
          <label className="form-check-label" htmlFor="returning-only">
            Returning only
          </label>
        </div>

        <a
          className="ul-btn ul-btn--sm ul-btn--outline"
          href={`${process.env.NEXT_PUBLIC_API_URL}/admin/vendor-applications/export${
            eventId ? `?event_id=${eventId}` : ""
          }`}
        >
          Export CSV
        </a>
      </div>

      {/* The bulk bar appears only with a selection, so it never competes with
          the table for attention. */}
      {selected.length > 0 && (
        <div className="ul-admin-bulkbar d-flex flex-wrap align-items-center gap-2 mb-3 p-2 border rounded">
          <strong>{selected.length} selected</strong>

          <button
            type="button"
            className="ul-btn ul-btn--sm"
            onClick={() =>
              setAccepting(rows.filter((r) => selected.includes(r.id)))
            }
          >
            Accept…
          </button>

          <button
            type="button"
            className="ul-btn ul-btn--sm ul-btn--outline"
            onClick={() => bulk("waitlisted")}
          >
            Waitlist
          </button>

          <button
            type="button"
            className="ul-btn ul-btn--sm ul-btn--outline"
            onClick={() => {
              // Rejecting many people at once should feel deliberate.
              if (
                window.confirm(
                  `Decline ${selected.length} application(s)? Each vendor is emailed.`
                )
              ) {
                bulk("rejected");
              }
            }}
          >
            Decline
          </button>

          <button
            type="button"
            className="ul-btn ul-btn--sm ul-btn--outline"
            onClick={() => setSelected([])}
          >
            Clear
          </button>
        </div>
      )}

      <div className="ul-admin-table-wrapper">
        <table className="ul-admin-table">
          <thead>
            <tr>
              <th style={{ width: 32 }}>
                <input
                  type="checkbox"
                  className="form-check-input"
                  checked={allSelected}
                  onChange={toggleAll}
                  aria-label="Select all"
                />
              </th>
              <th>Business</th>
              <th>Event</th>
              <th>Stall</th>
              <th>Fee</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>

          <tbody>
            {loading && (
              <tr>
                <td colSpan={7}>Loading…</td>
              </tr>
            )}

            {!loading && rows.length === 0 && (
              <tr>
                <td colSpan={7}>No applications match those filters.</td>
              </tr>
            )}

            {!loading &&
              rows.map((a) => {
                const meta = vendorStatusMeta(a.status);
                return (
                  <tr key={a.id}>
                    <td>
                      <input
                        type="checkbox"
                        className="form-check-input"
                        checked={selected.includes(a.id)}
                        onChange={() => toggle(a.id)}
                        aria-label={`Select ${a.profile?.business_name}`}
                      />
                    </td>
                    <td>
                      <strong>{a.profile?.business_name}</strong>
                      <div className="text-muted small">
                        {a.profile?.contact_name} · {a.profile?.email}
                      </div>
                      {a.is_returning && (
                        <span className="badge bg-secondary">Returning</span>
                      )}
                    </td>
                    <td>{a.event?.title}</td>
                    <td>
                      {a.assigned_stall_type?.name ??
                        a.requested_stall_type?.name ??
                        "—"}
                    </td>
                    <td>{a.fee ? formatFee(a.fee, a.fee_currency) : "—"}</td>
                    <td>
                      <span className={`badge bg-${meta.tone}`}>
                        {meta.label}
                      </span>
                    </td>
                    <td className="text-end">
                      <Link
                        href={`/admin/vendor-applications/${a.id}`}
                        className="ul-btn ul-btn--sm ul-btn--outline"
                      >
                        Open
                      </Link>
                    </td>
                  </tr>
                );
              })}
          </tbody>
        </table>
      </div>

      {data && (
        <Pager
          page={data.meta.current_page}
          lastPage={data.meta.last_page}
          total={data.meta.total}
          label="applications"
          busy={loading}
          onChange={setPage}
        />
      )}

      {accepting && (
        <VendorAcceptModal
          applications={accepting}
          stallTypes={tiersForSelectedEvent}
          onClose={() => setAccepting(null)}
          onDone={(message) => {
            setAccepting(null);
            setSelected([]);
            setNotice(message);
            load();
          }}
        />
      )}
    </>
  );
}
