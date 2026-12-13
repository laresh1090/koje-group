"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ApiError, adminOriginals, imageUrl, type OriginalsOrder, type OriginalsOrderStatus } from "@/utils/api";
import { naira, outfitHref } from "@/data/originals";
import { successToast } from "@/utils/alert";
import { CONTACT_BY, ContactLinks, ORDER_TONE, formatDate, formatSize } from "./shared";
import styles from "./originalsAdmin.module.css";

const STATUSES: Record<OriginalsOrderStatus, string> = {
  received: "Received",
  reviewing: "Checking measurements",
  awaiting_payment: "Awaiting payment",
  in_production: "In production",
  ready: "Ready",
  completed: "Completed",
  cancelled: "Cancelled",
};

/** One order: what was ordered, the measurements, and the controls to move it on. */
export default function OrderDetail({ reference }: { reference: string }) {
  const router = useRouter();
  const [order, setOrder] = useState<OriginalsOrder | null>(null);
  const [status, setStatus] = useState<OriginalsOrderStatus>("received");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const apply = (o: OriginalsOrder) => {
    setOrder(o);
    setStatus(o.status);
    setNotes(o.admin_notes ?? "");
  };

  const load = useCallback(async () => {
    try {
      apply((await adminOriginals.orders.show(reference)).data);
      setError(null);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "We could not load this order.");
    } finally {
      setLoading(false);
    }
  }, [reference]);

  useEffect(() => {
    const id = setTimeout(load, 0);
    return () => clearTimeout(id);
  }, [load]);

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      apply((await adminOriginals.orders.update(reference, { status, admin_notes: notes || null })).data);
      successToast("Order saved");
    } catch (e) {
      setError(e instanceof ApiError ? (e.firstError() ?? e.message) : "Could not save.");
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!window.confirm(`Delete order ${reference}? Its uploaded files are deleted too. This cannot be undone.`)) return;
    setBusy(true);
    try {
      await adminOriginals.orders.remove(reference);
      successToast("Order deleted");
      router.replace("/admin/originals/orders");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not delete.");
      setBusy(false);
    }
  };

  if (loading) return <p>Loading…</p>;

  if (!order) {
    return (
      <div className="ul-admin-card">
        <div className="alert alert-danger">{error ?? "Order not found."}</div>
        <Link href="/admin/originals/orders" className="ul-btn ul-btn--sm">
          Back to orders
        </Link>
      </div>
    );
  }

  const c = order.customer;

  return (
    <>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <Link href="/admin/originals/orders" className="ul-btn ul-btn--sm ul-btn--outline">
          <i className="bi bi-arrow-left" aria-hidden="true" /> All orders
        </Link>
        <span className={`badge bg-${ORDER_TONE[order.status]} fs-6`}>{order.status_label}</span>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="row g-3">
        <div className="col-lg-8">
          <div className="ul-admin-card">
            <div className="ul-admin-header">
              <h1>
                {order.outfit.name} · {order.reference}
              </h1>
            </div>

            <div className="d-flex flex-wrap gap-4">
              {order.outfit.image && (
                // eslint-disable-next-line @next/next/no-img-element
                <img className={styles.heroPhoto} src={imageUrl(order.outfit.image) ?? ""} alt={order.outfit.name} />
              )}
              <dl className={`${styles.facts} flex-grow-1`}>
                <div>
                  <dt>Fabric</dt>
                  <dd>{order.fabric.name}</dd>
                </div>
                <div>
                  <dt>Price at order time</dt>
                  <dd>{naira(order.fabric.price)}</dd>
                </div>
                <div>
                  <dt>Placed</dt>
                  <dd>{formatDate(order.created_at, true)}</dd>
                </div>
                <div>
                  <dt>Needed by</dt>
                  <dd>{formatDate(order.needed_by)}</dd>
                </div>
                {order.outfit.slug && (
                  <div>
                    <dt>Outfit page</dt>
                    <dd>
                      <a href={outfitHref(order.outfit.slug)} target="_blank" rel="noopener">
                        View on site <i className="bi bi-box-arrow-up-right" aria-hidden="true" />
                      </a>
                    </dd>
                  </div>
                )}
              </dl>
            </div>

            {order.notes && (
              <>
                <h2 className="ul-admin-subtitle">Customer&apos;s note</h2>
                <p className={styles.pre}>{order.notes}</p>
              </>
            )}
          </div>

          <div className="ul-admin-card">
            <div className="ul-admin-header">
              <h1>Measurements</h1>
            </div>

            {order.measurement_method === "enter" && (
              <>
                <p className={styles.muted}>Entered on the site, in {order.unit === "in" ? "inches" : "centimetres"}.</p>
                <table className={styles.measureTable}>
                  <tbody>
                    {order.measurements.map((m) => (
                      <tr key={m.key}>
                        <td>{m.label}</td>
                        <td>
                          {m.value} {order.unit}
                        </td>
                      </tr>
                    ))}
                    {order.custom_measurements.map((m, i) => (
                      <tr key={`c${i}`}>
                        <td>{m.name} (extra)</td>
                        <td>
                          {m.value} {order.unit}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>
            )}

            {order.measurement_method === "upload" && (
              <>
                {order.pasted_measurements && (
                  <>
                    <h2 className="ul-admin-subtitle mt-0">Pasted</h2>
                    <p className={styles.pre}>{order.pasted_measurements}</p>
                  </>
                )}
                {!!order.files?.length && (
                  <>
                    <h2 className="ul-admin-subtitle">Uploaded files</h2>
                    <ul className={styles.fileList}>
                      {order.files.map((f) => (
                        <li key={f.id}>
                          <a href={f.url} target="_blank" rel="noopener noreferrer">
                            <i className={`bi ${f.mime === "application/pdf" ? "bi-file-earmark-pdf" : "bi-file-earmark-image"}`} aria-hidden="true" />
                            <span className="flex-grow-1">{f.name}</span>
                            <span className={styles.muted}>{formatSize(f.size)}</span>
                          </a>
                        </li>
                      ))}
                    </ul>
                    <p className={`${styles.muted} mt-2`}>File links stay valid for an hour. Reload the page for fresh ones.</p>
                  </>
                )}
              </>
            )}

            {order.measurement_method === "fitting" && (
              <dl className={styles.facts}>
                <div>
                  <dt>Fitting</dt>
                  <dd>{order.fitting_type === "video" ? "Video call" : "In person, at the studio"}</dd>
                </div>
                <div>
                  <dt>Preferred date</dt>
                  <dd>{formatDate(order.fitting_date)}</dd>
                </div>
              </dl>
            )}
          </div>
        </div>

        <div className="col-lg-4">
          <div className="ul-admin-card">
            <div className="ul-admin-header">
              <h1>Customer</h1>
            </div>
            <dl className={styles.facts}>
              <div>
                <dt>Name</dt>
                <dd>
                  {c.name}
                  {c.has_account && <span className="badge bg-secondary ms-2">Has account</span>}
                </dd>
              </div>
              <div>
                <dt>Phone</dt>
                <dd>{c.phone}</dd>
              </div>
              <div>
                <dt>Email</dt>
                <dd>{c.email}</dd>
              </div>
              <div>
                <dt>City</dt>
                <dd>{c.city || "—"}</dd>
              </div>
              <div>
                <dt>Prefers</dt>
                <dd>{CONTACT_BY[c.contact_by] ?? c.contact_by}</dd>
              </div>
            </dl>
            <ContactLinks phone={c.phone} email={c.email} />
          </div>

          <div className="ul-admin-card ul-sform">
            <div className="ul-admin-header">
              <h1>Progress</h1>
            </div>
            <div className="form-group">
              <label htmlFor="order-status">Status</label>
              <select id="order-status" value={status} onChange={(e) => setStatus(e.target.value as OriginalsOrderStatus)}>
                {Object.entries(STATUSES).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label htmlFor="order-notes">Internal notes (never shown to the customer)</label>
              <textarea
                id="order-notes"
                rows={5}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Paid ₦85,000 by transfer on 2 Dec. Pickup on Saturday."
              />
            </div>
            <div className="d-flex flex-wrap gap-2">
              <button type="button" className="ul-btn ul-btn--sm" disabled={busy} onClick={save}>
                {busy ? "Saving…" : "Save"}
              </button>
              <button type="button" className="ul-btn ul-btn--sm ul-btn--danger" disabled={busy} onClick={remove}>
                Delete order
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
