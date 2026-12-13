"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ApiError, adminEssentials, imageUrl, type EssentialsAdminOrder, type EssentialsOrderStatus } from "@/utils/api";
import { naira, productHref } from "@/data/essentials";
import { successToast } from "@/utils/alert";
import { ContactLinks, formatDate } from "../originals/shared";
import { EMAIL_LABEL, ESSENTIALS_ORDER_TONE } from "./orderShared";
import styles from "../originals/originalsAdmin.module.css";

const ENDS: EssentialsOrderStatus[] = ["cancelled", "refunded"];

/** What the customer is told when staff pick each step. */
const EMAIL_FOR: Partial<Record<EssentialsOrderStatus, string>> = {
  shipped: "The customer gets an \"on its way\" email.",
  ready: "The customer gets a \"ready to collect\" email with the pickup address.",
  delivered: "The customer gets a thank-you email.",
  collected: "The customer gets a thank-you email.",
};

/** One Essentials order: what was bought, where it goes, and the controls to move it on. */
export default function EssentialsOrderDetail({ reference }: { reference: string }) {
  const [order, setOrder] = useState<EssentialsAdminOrder | null>(null);
  const [notes, setNotes] = useState("");
  const [target, setTarget] = useState<EssentialsOrderStatus | null>(null);
  const [note, setNote] = useState("");
  const [restock, setRestock] = useState(true);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const apply = (o: EssentialsAdminOrder) => {
    setOrder(o);
    setNotes(o.admin_notes ?? "");
    setTarget(null);
    setNote("");
    setRestock(true);
  };

  const load = useCallback(async () => {
    try {
      apply((await adminEssentials.orders.show(reference)).data);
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

  const run = async (fn: () => Promise<{ data: EssentialsAdminOrder }>, done: string) => {
    setBusy(true);
    setError(null);
    try {
      apply((await fn()).data);
      successToast(done);
    } catch (e) {
      setError(e instanceof ApiError ? (e.firstError() ?? e.message) : "Could not save.");
    } finally {
      setBusy(false);
    }
  };

  const confirmMove = () =>
    target &&
    run(
      () => adminEssentials.orders.move(reference, { status: target, note: note.trim() || null, restock }),
      `Marked ${order?.next.find((n) => n.status === target)?.label.toLowerCase() ?? target}`,
    );

  if (loading) return <p>Loading…</p>;

  if (!order) {
    return (
      <div className="ul-admin-card">
        <div className="alert alert-danger">{error ?? "Order not found."}</div>
        <Link href="/admin/essentials/orders" className="ul-btn ul-btn--sm">
          Back to orders
        </Link>
      </div>
    );
  }

  const c = order.customer;
  const pickup = order.method === "pickup";
  const tookStock = (order.items ?? []).some((i) => i.qty_taken > 0);
  const forward = order.next.filter((n) => !ENDS.includes(n.status));
  const ends = order.next.filter((n) => ENDS.includes(n.status));

  return (
    <>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <Link href="/admin/essentials/orders" className="ul-btn ul-btn--sm ul-btn--outline">
          <i className="bi bi-arrow-left" aria-hidden="true" /> All orders
        </Link>
        <span className={`badge bg-${ESSENTIALS_ORDER_TONE[order.status]} fs-6`}>{order.status_label}</span>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      {order.needs_attention && (
        <div className="alert alert-warning">
          <strong>
            <i className="bi bi-exclamation-triangle" aria-hidden="true" /> Needs attention
          </strong>
          <p className={`${styles.pre} my-2`}>{order.attention_note}</p>
          <button
            type="button"
            className="ul-btn ul-btn--sm"
            disabled={busy}
            onClick={() => run(() => adminEssentials.orders.resolve(reference), "Marked resolved")}
          >
            Mark resolved
          </button>
        </div>
      )}

      <div className="row g-3">
        <div className="col-lg-8">
          <div className="ul-admin-card">
            <div className="ul-admin-header">
              <h1>Order {order.reference}</h1>
            </div>

            <div className="ul-admin-table-wrapper">
              <table className="ul-admin-table">
                <thead>
                  <tr>
                    <th>Item</th>
                    <th>Size</th>
                    <th>Colour</th>
                    <th className="text-end">Qty</th>
                    <th className="text-end">Price</th>
                    <th className="text-end">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {(order.items ?? []).map((i) => (
                    <tr key={i.id}>
                      <td>
                        <div className={styles.rowMain}>
                          {i.image ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img className={styles.thumb} src={imageUrl(i.image) ?? ""} alt="" />
                          ) : (
                            <span className={styles.thumb} />
                          )}
                          <a href={productHref(i.slug)} target="_blank" rel="noopener" className={styles.rowLink}>
                            {i.name}
                          </a>
                        </div>
                      </td>
                      <td>{i.size}</td>
                      <td>{i.color ?? "—"}</td>
                      <td className="text-end">
                        {i.qty}
                        {order.paid_at && i.qty_taken < i.qty && !ENDS.includes(order.status) && (
                          <div className="text-danger small">{i.qty - i.qty_taken} short</div>
                        )}
                      </td>
                      <td className="text-end">{naira(i.unit_price)}</td>
                      <td className="text-end">{naira(i.line_total)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td colSpan={5} className="text-end">Subtotal</td>
                    <td className="text-end">{naira(order.subtotal)}</td>
                  </tr>
                  {order.discount > 0 && (
                    <tr>
                      <td colSpan={5} className="text-end">Discount{order.discount_code ? ` (${order.discount_code})` : ""}</td>
                      <td className="text-end">−{naira(order.discount)}</td>
                    </tr>
                  )}
                  <tr>
                    <td colSpan={5} className="text-end">{pickup ? "Pickup" : "Delivery"}</td>
                    <td className="text-end">{order.delivery_fee > 0 ? naira(order.delivery_fee) : "Free"}</td>
                  </tr>
                  <tr>
                    <td colSpan={5} className="text-end">
                      <strong>Total</strong>
                    </td>
                    <td className="text-end">
                      <strong>{naira(order.total)}</strong>
                    </td>
                  </tr>
                </tfoot>
              </table>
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
              <h1>{pickup ? "Pickup" : "Delivery"}</h1>
            </div>
            <dl className={styles.facts}>
              {pickup ? (
                <div>
                  <dt>Pickup point</dt>
                  <dd>
                    {order.place_name}
                    {order.place_detail && <div className={styles.muted}>{order.place_detail}</div>}
                  </dd>
                </div>
              ) : (
                <>
                  <div>
                    <dt>Address</dt>
                    <dd>
                      {order.address}
                      <br />
                      {order.city}, {order.state}
                    </dd>
                  </div>
                  {order.landmark && (
                    <div>
                      <dt>Landmark</dt>
                      <dd>{order.landmark}</dd>
                    </div>
                  )}
                  <div>
                    <dt>Zone</dt>
                    <dd>
                      {order.place_name ?? "—"}
                      {order.place_detail && <div className={styles.muted}>{order.place_detail}</div>}
                    </dd>
                  </div>
                </>
              )}
              <div>
                <dt>Placed</dt>
                <dd>{formatDate(order.created_at, true)}</dd>
              </div>
              <div>
                <dt>Paid</dt>
                <dd>{formatDate(order.paid_at, true)}</dd>
              </div>
            </dl>
          </div>

          <div className="ul-admin-card">
            <div className="ul-admin-header">
              <h1>History</h1>
            </div>
            <ul className="list-unstyled mb-0">
              {[...(order.events ?? [])].reverse().map((e) => (
                <li key={e.id} className="d-flex gap-3 py-2 border-bottom">
                  <span className={`badge bg-${ESSENTIALS_ORDER_TONE[e.to_status as EssentialsOrderStatus] ?? "secondary"} align-self-start`}>
                    {e.from_status === e.to_status ? "Note" : e.label}
                  </span>
                  <div className="flex-grow-1">
                    {e.note && <div className={styles.pre}>{e.note}</div>}
                    <div className={styles.muted}>
                      {formatDate(e.at, true)} · {e.by ?? "System"}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="col-lg-4">
          <div className="ul-admin-card ul-sform">
            <div className="ul-admin-header">
              <h1>Next step</h1>
            </div>

            {order.next.length === 0 && <p className={styles.muted}>This order is closed. Nothing more to do.</p>}

            {!target && order.next.length > 0 && (
              <div className="d-flex flex-wrap gap-2">
                {forward.map((n, i) => (
                  <button
                    key={n.status}
                    type="button"
                    className={`ul-btn ul-btn--sm ${i === 0 ? "" : "ul-btn--outline"}`}
                    disabled={busy}
                    onClick={() => setTarget(n.status)}
                  >
                    {i === 0 ? `Mark ${n.label.toLowerCase()}` : `Back to ${n.label.toLowerCase()}`}
                  </button>
                ))}
                {ends.map((n) => (
                  <button
                    key={n.status}
                    type="button"
                    className="ul-btn ul-btn--sm ul-btn--danger"
                    disabled={busy}
                    onClick={() => setTarget(n.status)}
                  >
                    {n.status === "cancelled" ? "Cancel order" : "Record refund"}
                  </button>
                ))}
              </div>
            )}

            {target && (
              <>
                <p>
                  Move to <strong>{order.next.find((n) => n.status === target)?.label}</strong>?
                  {EMAIL_FOR[target] && <span className={`d-block ${styles.muted}`}>{EMAIL_FOR[target]}</span>}
                  {target === "refunded" && (
                    <span className={`d-block ${styles.muted}`}>
                      This only records it. Send the money back from the Paystack dashboard.
                    </span>
                  )}
                </p>
                {ENDS.includes(target) && tookStock && (
                  <label className="d-flex align-items-center gap-2 mb-3">
                    <input type="checkbox" checked={restock} onChange={(e) => setRestock(e.target.checked)} />
                    Put the items back in stock
                  </label>
                )}
                <div className="form-group">
                  <label htmlFor="move-note">Note for the history (optional)</label>
                  <textarea id="move-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
                </div>
                <div className="d-flex flex-wrap gap-2">
                  <button
                    type="button"
                    className={`ul-btn ul-btn--sm ${ENDS.includes(target) ? "ul-btn--danger" : ""}`}
                    disabled={busy}
                    onClick={confirmMove}
                  >
                    {busy ? "Saving…" : "Confirm"}
                  </button>
                  <button type="button" className="ul-btn ul-btn--sm ul-btn--outline" disabled={busy} onClick={() => setTarget(null)}>
                    Back
                  </button>
                </div>
              </>
            )}
          </div>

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
            </dl>
            <ContactLinks phone={c.phone} email={c.email} />
          </div>

          <div className="ul-admin-card">
            <div className="ul-admin-header">
              <h1>Payment &amp; emails</h1>
            </div>
            {(order.payments ?? []).map((p) => (
              <div key={p.id} className="mb-2">
                <strong>{naira(p.amount)}</strong>{" "}
                <span className={`badge bg-${p.status === "success" ? "success" : p.status === "pending" ? "warning" : "secondary"}`}>
                  {p.status}
                </span>
                <div className={styles.muted}>
                  {p.provider}
                  {p.channel ? ` · ${p.channel}` : ""} · {p.reference}
                </div>
              </div>
            ))}
            <h2 className="ul-admin-subtitle">Emails sent</h2>
            {Object.keys(order.emails_sent).length === 0 ? (
              <p className={styles.muted}>None yet.</p>
            ) : (
              <ul className="list-unstyled mb-0">
                {Object.entries(order.emails_sent).map(([type, at]) => (
                  <li key={type}>
                    <i className="bi bi-envelope-check" aria-hidden="true" /> {EMAIL_LABEL[type] ?? type}{" "}
                    <span className={styles.muted}>{formatDate(at, true)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="ul-admin-card ul-sform">
            <div className="ul-admin-header">
              <h1>Staff notes</h1>
            </div>
            <div className="form-group">
              <label htmlFor="order-notes">Never shown to the customer</label>
              <textarea
                id="order-notes"
                rows={4}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Customer asked for delivery after 4pm."
              />
            </div>
            <button
              type="button"
              className="ul-btn ul-btn--sm"
              disabled={busy || notes === (order.admin_notes ?? "")}
              onClick={() => run(() => adminEssentials.orders.saveNotes(reference, notes.trim() || null), "Notes saved")}
            >
              Save notes
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
