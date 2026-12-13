"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ApiError,
  adminOriginals,
  imageUrl,
  type OriginalsOrder,
  type OriginalsOrderStatus,
  type Paginated,
} from "@/utils/api";
import { naira } from "@/data/originals";
import Pager from "../pager";
import { ORDER_TONE, StatusTabs, formatDate } from "./shared";
import styles from "./originalsAdmin.module.css";

const METHOD: Record<string, string> = {
  enter: "Entered",
  upload: "Pasted / uploaded",
  fitting: "Fitting",
};

/** The Koje Originals order desk. */
export default function OrdersTable() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [data, setData] = useState<
    | (Paginated<OriginalsOrder> & {
        statuses: Record<OriginalsOrderStatus, string>;
        counts: Partial<Record<OriginalsOrderStatus, number>>;
      })
    | null
  >(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await adminOriginals.orders.list({ page, status: status || undefined, search: search || undefined }));
      setError(null);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "We could not load orders.");
    } finally {
      setLoading(false);
    }
  }, [page, status, search]);

  // Deferred: avoids a synchronous setState in the effect and debounces search.
  useEffect(() => {
    const id = setTimeout(load, search ? 300 : 0);
    return () => clearTimeout(id);
  }, [load, search]);

  const rows = data?.data ?? [];

  return (
    <div className="ul-admin-card">
      <div className="ul-admin-header">
        <h1>Outfit Orders</h1>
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
        <input
          type="search"
          className="form-control w-auto flex-grow-1"
          placeholder="Search reference, name, email, phone or outfit"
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
              <th>Outfit</th>
              <th>Customer</th>
              <th>Fabric</th>
              <th>Measurements</th>
              <th>Placed</th>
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
                <td colSpan={7}>
                  {search || status ? "No orders match those filters." : "No orders yet. They will appear here as soon as someone orders."}
                </td>
              </tr>
            )}
            {!loading &&
              rows.map((o) => (
                <tr key={o.id}>
                  <td>
                    <div className={styles.rowMain}>
                      {o.outfit.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img className={styles.thumb} src={imageUrl(o.outfit.image) ?? ""} alt="" />
                      ) : (
                        <span className={styles.thumb} />
                      )}
                      <div>
                        <Link href={`/admin/originals/orders/${o.reference}`} className={styles.rowLink}>
                          {o.outfit.name}
                        </Link>
                        <div className={styles.muted}>{o.reference}</div>
                      </div>
                    </div>
                  </td>
                  <td>
                    <strong>{o.customer.name}</strong>
                    <div className={styles.muted}>{o.customer.phone}</div>
                  </td>
                  <td>
                    {o.fabric.name}
                    <div className={styles.muted}>{naira(o.fabric.price)}</div>
                  </td>
                  <td>
                    {METHOD[o.measurement_method]}
                    {o.measurement_method === "fitting" && o.fitting_date && (
                      <div className={styles.muted}>{formatDate(o.fitting_date)}</div>
                    )}
                  </td>
                  <td>
                    {formatDate(o.created_at)}
                    {o.needed_by && <div className={styles.muted}>Needed {formatDate(o.needed_by)}</div>}
                  </td>
                  <td>
                    <span className={`badge bg-${ORDER_TONE[o.status]}`}>{o.status_label}</span>
                  </td>
                  <td className="text-end">
                    <Link href={`/admin/originals/orders/${o.reference}`} className="ul-btn ul-btn--sm ul-btn--outline">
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
