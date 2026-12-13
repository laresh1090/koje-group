"use client";

import { useCallback, useEffect, useState } from "react";
import { admin, type EventDonation } from "@/utils/api";
import { successToast, errorAlert } from "@/utils/alert";
import { formatShortDate } from "@/utils/format";
import Pager from "./pager";

type Summary = {
  currency: string;
  status: string;
  count: number;
  total: number;
};

export default function DonationsTable() {
  const [rows, setRows] = useState<EventDonation[]>([]);
  const [summary, setSummary] = useState<Summary[]>([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadedPage, setLoadedPage] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    () =>
      Promise.all([admin.donations.list(page), admin.donations.summary()])
        .then(([list, sum]) => {
          setRows(list.data);
          setLastPage(list.meta.last_page);
          setTotal(list.meta.total);
          setSummary(sum.data);
          setError(null);
          // Tracked separately from `page` so the pager can tell "showing this
          // page" from "still fetching it" without a synchronous setState.
          setLoadedPage(page);
        })
        .catch(() => setError("Failed to load donations."))
        .finally(() => setLoading(false)),
    [page]
  );

  useEffect(() => {
    load();
  }, [load]);

  /** True while the visible rows still belong to a different page. */
  const fetching = loading || loadedPage !== page;

  const setStatus = async (
    donation: EventDonation,
    status: EventDonation["status"]
  ) => {
    try {
      await admin.donations.setStatus(donation.id, status);
      successToast("Donation status updated");
      await load();
    } catch {
      errorAlert("Could not update the donation", "Please try again.");
    }
  };

  // Only the first load blanks the card. Paging keeps the table on screen so
  // the page doesn't collapse and jump under the admin on every click.
  if (loading && rows.length === 0) return <p>Loading donations…</p>;
  if (error && rows.length === 0)
    return <p style={{ color: "var(--ttRed)" }}>{error}</p>;

  // Grouped by currency and never combined: NGN and USD cannot be added
  // together, and no exchange rate is applied anywhere in this feature.
  const confirmed = summary.filter((s) => s.status === "confirmed");
  const pledged = summary.filter((s) => s.status === "pledged");

  return (
    <div className="ul-admin-card">
      <div className="ul-admin-header">
        <h1>Donations</h1>
      </div>

      <div className="ul-donation-summary">
        <div>
          <span className="label">Confirmed received</span>
          {confirmed.length === 0 ? (
            <strong>—</strong>
          ) : (
            confirmed.map((s) => (
              <strong key={s.currency}>
                {s.currency} {s.total.toLocaleString()}{" "}
                <em>({s.count})</em>
              </strong>
            ))
          )}
        </div>
        <div>
          <span className="label">Pledged, not yet confirmed</span>
          {pledged.length === 0 ? (
            <strong>—</strong>
          ) : (
            pledged.map((s) => (
              <strong key={s.currency}>
                {s.currency} {s.total.toLocaleString()} <em>({s.count})</em>
              </strong>
            ))
          )}
        </div>
      </div>

      <p className="ul-admin-note">
        Amounts are <strong>self-reported by donors</strong> — no payment gateway
        is involved. Mark a donation as confirmed only once you have seen the
        transfer land. Totals are shown per currency and are never combined.
      </p>

      {error && rows.length > 0 && (
        <p style={{ color: "var(--ttRed)" }}>{error}</p>
      )}

      {rows.length === 0 ? (
        <div className="ul-admin-empty">
          <div className="icon">
            <i className="bi bi-heart" />
          </div>
          <h3>No donations recorded yet</h3>
          <p>
            Pledges appear here once donors use the &ldquo;Support this
            event&rdquo; button. Add a receiving account first so they have
            somewhere to send money.
          </p>
        </div>
      ) : (
        <div className="ul-admin-table-wrapper">
          <table className="ul-admin-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Donor</th>
                <th>Event</th>
                <th>Amount (reported)</th>
                <th>Reference</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((d) => (
                <tr key={d.id}>
                  <td data-label="Date" className="ul-cell-muted">
                    {formatShortDate(d.created_at)}
                  </td>
                  <td data-label="Donor" className="ul-cell-tight" title={d.email}>
                    {d.name}
                    <br />
                    <small>{d.email}</small>
                  </td>
                  <td
                    data-label="Event"
                    className="ul-cell-tight"
                    title={d.event?.title ?? ""}
                  >
                    {d.event?.title ?? "—"}
                  </td>
                  <td data-label="Amount (reported)">
                    {d.pledged_amount && d.currency
                      ? `${d.currency} ${Number(d.pledged_amount).toLocaleString()}`
                      : "—"}
                  </td>
                  <td data-label="Reference" className="ul-cell-muted">
                    {d.reference ?? "—"}
                  </td>
                  <td data-label="Status">
                    <span className={`ul-status ul-status--${d.status}`}>
                      {d.status}
                    </span>
                  </td>
                  <td data-label="Actions" style={{ whiteSpace: "nowrap" }}>
                    {d.status !== "confirmed" && (
                      <button
                        type="button"
                        className="ul-btn ul-btn--sm"
                        onClick={() => setStatus(d, "confirmed")}
                      >
                        Confirm
                      </button>
                    )}{" "}
                    {d.status !== "void" && (
                      <button
                        type="button"
                        className="ul-btn ul-btn--sm ul-btn--outline"
                        onClick={() => setStatus(d, "void")}
                      >
                        Void
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Pager
        page={page}
        lastPage={lastPage}
        total={total}
        label="donations"
        busy={fetching}
        onChange={setPage}
      />
    </div>
  );
}
