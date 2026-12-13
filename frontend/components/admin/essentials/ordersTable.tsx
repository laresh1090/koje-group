"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ApiError,
  adminEssentials,
  essentialsOrderQuery,
  type EssentialsAdminOrder,
  type EssentialsOrderStatus,
  type Paginated,
} from "@/utils/api";
import { naira } from "@/data/essentials";
import { downloadAuthedFile } from "@/utils/download";
import { errorAlert } from "@/utils/alert";
import Pager from "../pager";
import { StatusTabs, formatDate } from "../originals/shared";
import { ESSENTIALS_ORDER_TONE } from "./orderShared";
import styles from "../originals/originalsAdmin.module.css";

type ListData = Paginated<EssentialsAdminOrder> & {
  statuses: Record<EssentialsOrderStatus, string>;
  counts: Partial<Record<EssentialsOrderStatus, number>>;
  attention: number;
};

/** The Koje Essentials order desk. */
export default function EssentialsOrdersTable({
  initialStatus = "",
  initialAttention = false,
}: {
  initialStatus?: string;
  initialAttention?: boolean;
}) {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState(initialStatus);
  const [method, setMethod] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [attention, setAttention] = useState(initialAttention);
  const [search, setSearch] = useState("");
  const [data, setData] = useState<ListData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const filters = { status, method, from, to, attention, search: search.trim() };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await adminEssentials.orders.list({ page, status, method, from, to, attention, search: search.trim() }));
      setError(null);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "We could not load orders.");
    } finally {
      setLoading(false);
    }
  }, [page, status, method, from, to, attention, search]);

  useEffect(() => {
    const id = setTimeout(load, search ? 300 : 0);
    return () => clearTimeout(id);
  }, [load, search]);

  /** Every filter change goes back to page 1. */
  const set =
    <T,>(fn: (v: T) => void) =>
    (v: T) => {
      fn(v);
      setPage(1);
    };

  const exportCsv = async () => {
    try {
      await downloadAuthedFile(`/admin/essentials/orders/export?${essentialsOrderQuery(filters)}`, "essentials-orders.csv");
    } catch {
      errorAlert("Could not export", "Please try again.");
    }
  };

  const rows = data?.data ?? [];
  const filtered = !!(status || method || from || to || attention || search.trim());

  return (
    <div className="ul-admin-card">
      <div className="ul-admin-header">
        <h1>Orders</h1>
        <div className="ul-admin-actions">
          <button type="button" className="ul-btn ul-btn--sm ul-btn--outline" onClick={exportCsv} disabled={!data?.meta.total}>
            <i className="bi bi-download" aria-hidden="true" /> Export CSV
          </button>
        </div>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      {!!data?.attention && !attention && (
        <div className="alert alert-warning d-flex flex-wrap align-items-center justify-content-between gap-2">
          <span>
            <i className="bi bi-exclamation-triangle" aria-hidden="true" /> {data.attention} order
            {data.attention === 1 ? " needs" : "s need"} attention (e.g. an item ran out after payment).
          </span>
          <button type="button" className="ul-btn ul-btn--sm" onClick={() => set(setAttention)(true)}>
            Show {data.attention === 1 ? "it" : "them"}
          </button>
        </div>
      )}

      {data && (
        <StatusTabs statuses={data.statuses} counts={data.counts} value={status} onChange={set(setStatus)} />
      )}

      <div className="koje-toolbar">
        <select className="form-select w-auto" value={method} onChange={(e) => set(setMethod)(e.target.value)}>
          <option value="">Delivery &amp; pickup</option>
          <option value="delivery">Delivery</option>
          <option value="pickup">Pickup</option>
        </select>
        <input
          type="date"
          className="form-control w-auto"
          aria-label="Placed from"
          value={from}
          onChange={(e) => set(setFrom)(e.target.value)}
        />
        <input
          type="date"
          className="form-control w-auto"
          aria-label="Placed to"
          value={to}
          onChange={(e) => set(setTo)(e.target.value)}
        />
        <label className="d-flex align-items-center gap-2 mb-0">
          <input type="checkbox" checked={attention} onChange={(e) => set(setAttention)(e.target.checked)} />
          Needs attention
        </label>
        <input
          type="search"
          className="form-control w-auto flex-grow-1"
          placeholder="Search order number, name, email or phone"
          value={search}
          onChange={(e) => set(setSearch)(e.target.value)}
        />
      </div>

      <div className="ul-admin-table-wrapper">
        <table className="ul-admin-table">
          <thead>
            <tr>
              <th>Order</th>
              <th>Customer</th>
              <th>Items</th>
              <th>Total</th>
              <th>Method</th>
              <th>Placed</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={8}>Loading…</td>
              </tr>
            )}
            {!loading && rows.length === 0 && (
              <tr>
                <td colSpan={8}>
                  {filtered ? "No orders match those filters." : "No orders yet. They will appear here as soon as someone checks out."}
                </td>
              </tr>
            )}
            {!loading &&
              rows.map((o) => (
                <tr key={o.id}>
                  <td>
                    <Link href={`/admin/essentials/orders/${o.reference}`} className={styles.rowLink}>
                      {o.reference}
                    </Link>
                    {o.needs_attention && (
                      <div>
                        <span className="badge bg-danger">
                          <i className="bi bi-exclamation-triangle" aria-hidden="true" /> Needs attention
                        </span>
                      </div>
                    )}
                  </td>
                  <td>
                    <strong>{o.customer.name}</strong>
                    <div className={styles.muted}>{o.customer.phone}</div>
                  </td>
                  <td>{o.qty_count ?? o.items_count} pc{(o.qty_count ?? 0) === 1 ? "" : "s"}</td>
                  <td>{naira(o.total)}</td>
                  <td>
                    {o.method === "pickup" ? "Pickup" : "Delivery"}
                    {o.place_name && <div className={styles.muted}>{o.place_name}</div>}
                  </td>
                  <td>{formatDate(o.created_at, true)}</td>
                  <td>
                    <span className={`badge bg-${ESSENTIALS_ORDER_TONE[o.status]}`}>{o.status_label}</span>
                  </td>
                  <td className="text-end">
                    <Link href={`/admin/essentials/orders/${o.reference}`} className="ul-btn ul-btn--sm ul-btn--outline">
                      Open
                    </Link>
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
          label="orders"
          busy={loading}
          onChange={setPage}
        />
      )}
    </div>
  );
}
