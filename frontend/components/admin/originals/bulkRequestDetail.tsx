"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ApiError, adminOriginals, type OriginalsBulkRequest, type OriginalsBulkStatus } from "@/utils/api";
import { naira } from "@/data/originals";
import { successToast } from "@/utils/alert";
import { BULK_TONE, CONTACT_BY, ContactLinks, formatDate, formatSize } from "./shared";
import styles from "./originalsAdmin.module.css";

const STATUSES: Record<OriginalsBulkStatus, string> = {
  new: "New",
  contacted: "Contacted",
  quoted: "Quote sent",
  sampling: "Sample",
  in_production: "In production",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

const SIZING: Record<string, string> = {
  breakdown: "Counts per size",
  sheet: "Uploaded size list",
  visit: "Asked us to come and measure",
};

const FILE_KIND: Record<string, string> = {
  logo: "Logo",
  reference: "Design / reference",
  sheet: "Size list",
};

/** One uniform / bulk request: what they need, and the controls to quote and move it on. */
export default function BulkRequestDetail({ reference }: { reference: string }) {
  const router = useRouter();
  const [req, setReq] = useState<OriginalsBulkRequest | null>(null);
  const [status, setStatus] = useState<OriginalsBulkStatus>("new");
  const [quote, setQuote] = useState("");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const apply = (r: OriginalsBulkRequest) => {
    setReq(r);
    setStatus(r.status);
    setQuote(r.quoted_amount !== null ? String(r.quoted_amount) : "");
    setNotes(r.admin_notes ?? "");
  };

  const load = useCallback(async () => {
    try {
      apply((await adminOriginals.bulkRequests.show(reference)).data);
      setError(null);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "We could not load this request.");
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
      apply(
        (
          await adminOriginals.bulkRequests.update(reference, {
            status,
            quoted_amount: quote.trim() === "" ? null : Number(quote),
            admin_notes: notes || null,
          })
        ).data
      );
      successToast("Request saved");
    } catch (e) {
      setError(e instanceof ApiError ? (e.firstError() ?? e.message) : "Could not save.");
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!window.confirm(`Delete request ${reference}? Its uploaded files are deleted too. This cannot be undone.`)) return;
    setBusy(true);
    try {
      await adminOriginals.bulkRequests.remove(reference);
      successToast("Request deleted");
      router.replace("/admin/originals/bulk-requests");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not delete.");
      setBusy(false);
    }
  };

  if (loading) return <p>Loading…</p>;

  if (!req) {
    return (
      <div className="ul-admin-card">
        <div className="alert alert-danger">{error ?? "Request not found."}</div>
        <Link href="/admin/originals/bulk-requests" className="ul-btn ul-btn--sm">
          Back to requests
        </Link>
      </div>
    );
  }

  const c = req.contact;
  const breakdownTotal = req.size_breakdown.reduce((s, r) => s + r.quantity, 0);

  return (
    <>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <Link href="/admin/originals/bulk-requests" className="ul-btn ul-btn--sm ul-btn--outline">
          <i className="bi bi-arrow-left" aria-hidden="true" /> All requests
        </Link>
        <span className={`badge bg-${BULK_TONE[req.status]} fs-6`}>{req.status_label}</span>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="row g-3">
        <div className="col-lg-8">
          <div className="ul-admin-card">
            <div className="ul-admin-header">
              <h1>
                {req.organisation} · {req.reference}
              </h1>
            </div>
            <dl className={styles.facts}>
              <div>
                <dt>Request</dt>
                <dd>{req.kind_label}</dd>
              </div>
              <div>
                <dt>Type</dt>
                <dd>{req.org_type_label}</dd>
              </div>
              <div>
                <dt>Items</dt>
                <dd>{req.items.join(", ")}</dd>
              </div>
              <div>
                <dt>Quantity</dt>
                <dd>{req.quantity.toLocaleString()} pieces</dd>
              </div>
              <div>
                <dt>Deadline</dt>
                <dd>{formatDate(req.deadline)}</dd>
              </div>
              <div>
                <dt>Budget</dt>
                <dd>{req.budget || "—"}</dd>
              </div>
              <div>
                <dt>Logo / branding</dt>
                <dd>{req.needs_branding ? "Yes" : "No"}</dd>
              </div>
              <div>
                <dt>Colours</dt>
                <dd>{req.colours || "—"}</dd>
              </div>
              <div>
                <dt>Received</dt>
                <dd>{formatDate(req.created_at, true)}</dd>
              </div>
            </dl>

            {req.fabric_preference && (
              <>
                <h2 className="ul-admin-subtitle">Fabric preference</h2>
                <p className={styles.pre}>{req.fabric_preference}</p>
              </>
            )}
            {req.notes && (
              <>
                <h2 className="ul-admin-subtitle">Notes</h2>
                <p className={styles.pre}>{req.notes}</p>
              </>
            )}
          </div>

          <div className="ul-admin-card">
            <div className="ul-admin-header">
              <h1>Sizes</h1>
            </div>
            <p className={styles.muted}>{SIZING[req.sizing_method]}</p>
            {req.sizing_method === "breakdown" && (
              <table className={styles.measureTable}>
                <tbody>
                  {req.size_breakdown.map((r, i) => (
                    <tr key={i}>
                      <td>{r.size}</td>
                      <td>{r.quantity.toLocaleString()}</td>
                    </tr>
                  ))}
                  <tr>
                    <td>
                      <strong>Total</strong>
                    </td>
                    <td>{breakdownTotal.toLocaleString()}</td>
                  </tr>
                </tbody>
              </table>
            )}
          </div>

          {!!req.files?.length && (
            <div className="ul-admin-card">
              <div className="ul-admin-header">
                <h1>Files</h1>
              </div>
              <ul className={styles.fileList}>
                {req.files.map((f) => (
                  <li key={f.id}>
                    <a href={f.url} target="_blank" rel="noopener noreferrer">
                      <i className="bi bi-paperclip" aria-hidden="true" />
                      <span className="flex-grow-1">
                        {f.name}
                        <span className={`${styles.muted} d-block`}>{FILE_KIND[f.kind]}</span>
                      </span>
                      <span className={styles.muted}>{formatSize(f.size)}</span>
                    </a>
                  </li>
                ))}
              </ul>
              <p className={`${styles.muted} mt-2`}>File links stay valid for an hour. Reload the page for fresh ones.</p>
            </div>
          )}
        </div>

        <div className="col-lg-4">
          <div className="ul-admin-card">
            <div className="ul-admin-header">
              <h1>Contact</h1>
            </div>
            <dl className={styles.facts}>
              <div>
                <dt>Name</dt>
                <dd>{c.name}</dd>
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
              <h1>Quote &amp; progress</h1>
            </div>
            <div className="form-group">
              <label htmlFor="bulk-status">Status</label>
              <select id="bulk-status" value={status} onChange={(e) => setStatus(e.target.value as OriginalsBulkStatus)}>
                {Object.entries(STATUSES).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label htmlFor="bulk-quote">Quoted total (₦)</label>
              <input
                id="bulk-quote"
                type="number"
                min={0}
                step="any"
                value={quote}
                onChange={(e) => setQuote(e.target.value)}
                placeholder="e.g. 1500000"
              />
              {quote && Number(quote) > 0 && (
                <small className={styles.muted}>
                  {naira(Number(quote))} · about {naira(Number(quote) / Math.max(1, req.quantity))} each
                </small>
              )}
            </div>
            <div className="form-group">
              <label htmlFor="bulk-notes">Internal notes (never shown to the customer)</label>
              <textarea id="bulk-notes" rows={5} value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>
            <div className="d-flex flex-wrap gap-2">
              <button type="button" className="ul-btn ul-btn--sm" disabled={busy} onClick={save}>
                {busy ? "Saving…" : "Save"}
              </button>
              <button type="button" className="ul-btn ul-btn--sm ul-btn--danger" disabled={busy} onClick={remove}>
                Delete request
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
