"use client";

import { useCallback, useEffect, useState } from "react";
import { ApiError, adminVendors, type Paginated } from "@/utils/api";
import { formatFee } from "@/utils/vendorStatus";
import Pager from "./pager";
import StatTile, { StatGrid } from "./statTile";

type PaymentRow = {
  id: number;
  email: string;
  provider: string;
  provider_reference: string | null;
  our_reference: string;
  amount: string;
  currency: string;
  status: string;
  channel: string | null;
  paid_at: string | null;
  verified_at: string | null;
  is_manual: boolean;
};

type Summary = Record<
  string,
  {
    by_status: Record<string, { count: number; total: number }>;
    confirmed_total: number;
  }
>;

const TONE: Record<string, string> = {
  success: "success",
  pending: "secondary",
  failed: "danger",
  abandoned: "secondary",
  refunded: "warning",
};

/**
 * Verified money.
 *
 * Kept visibly separate from the donations table: donations are self-reported
 * pledges that nobody has confirmed, these are payments a gateway (or an admin
 * who saw the transfer) verified. Showing them together would blur the one
 * distinction that matters about both.
 */
export default function PaymentsTable() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [data, setData] = useState<Paginated<PaymentRow> | null>(null);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminVendors.payments.list({
        page,
        status: status || undefined,
        search: search || undefined,
      });
      setData(res as unknown as Paginated<PaymentRow>);
      setError(null);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "We could not load payments.");
    } finally {
      setLoading(false);
    }
  }, [page, status, search]);

  // Deferred and debounced — see submissionsTable for the same pattern.
  useEffect(() => {
    const id = setTimeout(load, search ? 300 : 0);
    return () => clearTimeout(id);
  }, [load, search]);

  useEffect(() => {
    adminVendors.payments
      .summary()
      .then((res) => setSummary(res.data))
      .catch(() => undefined);
  }, []);

  const rows = data?.data ?? [];

  return (
    <>
      {error && <div className="alert alert-danger">{error}</div>}

      {/* One card per currency. Never a combined total — with more than one
          currency in play a single figure is meaningless. */}
      {summary && Object.keys(summary).length > 0 && (
        <StatGrid>
          {Object.entries(summary).map(([currency, s]) => (
            <StatTile
              key={currency}
              label={`Received (${currency})`}
              value={formatFee(s.confirmed_total, currency)}
              icon="bi-credit-card"
              tone="good"
              note={`${s.by_status.success?.count ?? 0} successful · ${
                s.by_status.pending?.count ?? 0
              } pending`}
            />
          ))}
        </StatGrid>
      )}

      <div className="koje-toolbar">
        <select
          className="form-select"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All statuses</option>
          <option value="success">Successful</option>
          <option value="pending">Pending</option>
          <option value="failed">Failed</option>
          <option value="refunded">Refunded</option>
        </select>

        <input
          type="search"
          className="form-control w-auto flex-grow-1"
          placeholder="Search email or reference"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
        />
      </div>

      <div className="ul-admin-table-wrapper">
        <table className="ul-admin-table">
          <thead>
            <tr>
              <th>Paid by</th>
              <th>Amount</th>
              <th>Reference</th>
              <th>Method</th>
              <th>Status</th>
              <th>Date</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={6}>Loading…</td>
              </tr>
            )}

            {!loading && rows.length === 0 && (
              <tr>
                <td colSpan={6}>No payments yet.</td>
              </tr>
            )}

            {!loading &&
              rows.map((p) => (
                <tr key={p.id}>
                  <td>{p.email}</td>
                  <td>{formatFee(p.amount, p.currency)}</td>
                  <td className="small">
                    {p.provider_reference ?? p.our_reference}
                  </td>
                  <td>
                    {p.is_manual ? (
                      <span className="badge bg-info">Manual</span>
                    ) : (
                      p.provider
                    )}
                    {p.channel && (
                      <div className="text-muted small">{p.channel}</div>
                    )}
                  </td>
                  <td>
                    <span className={`badge bg-${TONE[p.status] ?? "secondary"}`}>
                      {p.status}
                    </span>
                    {/* A success with no verified_at was never checked
                        server-side, which should never happen — flag it. */}
                    {p.status === "success" && !p.verified_at && (
                      <span className="badge bg-danger ms-1">Unverified</span>
                    )}
                  </td>
                  <td className="small">
                    {p.paid_at ? new Date(p.paid_at).toLocaleString() : "—"}
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>

      {data && (
        <Pager
          page={data.meta.current_page}
          lastPage={data.meta.last_page}
          total={data.meta.total}
          label="payments"
          busy={loading}
          onChange={setPage}
        />
      )}
    </>
  );
}
