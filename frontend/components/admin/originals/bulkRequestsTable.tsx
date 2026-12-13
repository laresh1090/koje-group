"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ApiError,
  adminOriginals,
  type OriginalsBulkRequest,
  type OriginalsBulkStatus,
  type Paginated,
} from "@/utils/api";
import { naira } from "@/data/originals";
import Pager from "../pager";
import { BULK_TONE, StatusTabs, formatDate } from "./shared";
import styles from "./originalsAdmin.module.css";

/** The uniform / bulk production request desk. */
export default function BulkRequestsTable() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const [kind, setKind] = useState("");
  const [search, setSearch] = useState("");
  const [data, setData] = useState<
    | (Paginated<OriginalsBulkRequest> & {
        statuses: Record<OriginalsBulkStatus, string>;
        kinds: Record<string, string>;
        counts: Partial<Record<OriginalsBulkStatus, number>>;
      })
    | null
  >(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(
        await adminOriginals.bulkRequests.list({
          page,
          status: status || undefined,
          search: search || undefined,
          kind: kind || undefined,
        })
      );
      setError(null);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "We could not load requests.");
    } finally {
      setLoading(false);
    }
  }, [page, status, search, kind]);

  useEffect(() => {
    const id = setTimeout(load, search ? 300 : 0);
    return () => clearTimeout(id);
  }, [load, search]);

  const rows = data?.data ?? [];

  return (
    <div className="ul-admin-card">
      <div className="ul-admin-header">
        <h1>Uniform &amp; Bulk Requests</h1>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      {data && (
        <StatusTabs
          statuses={data.statuses}
          counts={data.counts}
          value={status}
          onChange={(s) => {
            setStatus(s);
            setPage(1);
          }}
        />
      )}

      <div className="koje-toolbar">
        <select
          className="form-select"
          aria-label="Which page"
          value={kind}
          onChange={(e) => {
            setKind(e.target.value);
            setPage(1);
          }}
        >
          <option value="">Uniforms and bulk orders</option>
          <option value="uniforms">Uniforms only</option>
          <option value="production">Bulk production only</option>
        </select>
        <input
          type="search"
          className="form-control w-auto flex-grow-1"
          placeholder="Search reference, organisation, contact, email or phone"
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
              <th>Organisation</th>
              <th>Contact</th>
              <th>Items</th>
              <th>Qty</th>
              <th>Deadline</th>
              <th>Quote</th>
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
                  {search || status ? "No requests match those filters." : "No requests yet."}
                </td>
              </tr>
            )}
            {!loading &&
              rows.map((r) => (
                <tr key={r.id}>
                  <td>
                    <Link href={`/admin/originals/bulk-requests/${r.reference}`} className={styles.rowLink}>
                      {r.organisation}
                    </Link>
                    <div className={styles.muted}>
                      {r.org_type_label} · {r.reference}
                    </div>
                    <span className={`badge ${r.kind === "production" ? "bg-dark" : "bg-secondary"}`}>{r.kind_label}</span>
                  </td>
                  <td>
                    <strong>{r.contact.name}</strong>
                    <div className={styles.muted}>{r.contact.phone}</div>
                  </td>
                  <td>{r.items.join(", ")}</td>
                  <td>{r.quantity.toLocaleString()}</td>
                  <td>{formatDate(r.deadline)}</td>
                  <td>{r.quoted_amount !== null ? naira(r.quoted_amount) : "—"}</td>
                  <td>
                    <span className={`badge bg-${BULK_TONE[r.status]}`}>{r.status_label}</span>
                  </td>
                  <td className="text-end">
                    <Link
                      href={`/admin/originals/bulk-requests/${r.reference}`}
                      className="ul-btn ul-btn--sm ul-btn--outline"
                    >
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
          label="requests"
          busy={loading}
          onChange={setPage}
        />
      )}
    </div>
  );
}
