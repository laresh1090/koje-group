"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ApiError,
  adminVendors,
  type VendorApplication,
  type VendorApplicationStatus,
} from "@/utils/api";
import { formatFee, vendorStatusMeta } from "@/utils/vendorStatus";
import AnswerValue from "@/components/admin/answerValue";

/**
 * One application, everything an admin can see and do.
 *
 * This view carries the private material — admin notes and the decision history
 * — which the vendor-facing resource deliberately omits. Anything added here
 * should be checked against that split before it ships.
 */
export default function VendorApplicationDetailAdmin({ id }: { id: number }) {
  const [application, setApplication] = useState<VendorApplication | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [stallNumber, setStallNumber] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await adminVendors.applications.show(id);
      setApplication(res.data);
      setNotes(res.data.admin_notes ?? "");
      setStallNumber(res.data.stall_number ?? "");
      setError(null);
    } catch (e) {
      setError(
        e instanceof ApiError ? e.message : "We could not load that application."
      );
    } finally {
      setLoading(false);
    }
  }, [id]);

  // Deferred by a tick: React 19 treats a synchronous setState inside an effect
  // as a cascading render. Same shape the existing admin tables use.
  useEffect(() => {
    const id = setTimeout(load, 0);
    return () => clearTimeout(id);
  }, [load]);

  const move = async (to: VendorApplicationStatus, note?: string) => {
    setBusy(true);
    setError(null);
    try {
      await adminVendors.applications.transition(id, { to, note });
      setNotice("Updated. The vendor has been emailed where appropriate.");
      load();
    } catch (e) {
      setError(
        e instanceof ApiError ? (e.firstError() ?? e.message) : "That failed."
      );
    } finally {
      setBusy(false);
    }
  };

  const saveFields = async () => {
    setBusy(true);
    try {
      await adminVendors.applications.update(id, {
        admin_notes: notes,
        stall_number: stallNumber,
      });
      setNotice("Saved.");
      load();
    } catch (e) {
      setError(
        e instanceof ApiError ? (e.firstError() ?? e.message) : "That failed."
      );
    } finally {
      setBusy(false);
    }
  };

  const markPaid = async () => {
    const reference = window.prompt(
      "Bank reference (optional) — records money that arrived outside the payment gateway:"
    );
    if (reference === null) return;

    setBusy(true);
    try {
      await adminVendors.applications.markPaid(id, {
        reference: reference || undefined,
      });
      setNotice("Recorded as paid.");
      load();
    } catch (e) {
      setError(
        e instanceof ApiError ? (e.firstError() ?? e.message) : "That failed."
      );
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <p>Loading…</p>;

  if (error && !application) {
    return (
      <>
        <div className="alert alert-danger">{error}</div>
        <Link href="/admin/vendor-applications" className="ul-btn ul-btn--sm">
          Back
        </Link>
      </>
    );
  }

  if (!application) return null;

  const meta = vendorStatusMeta(application.status);
  const owes =
    application.status === "accepted" ||
    application.status === "awaiting_payment";

  return (
    <>
      <div className="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-3">
        <div>
          <h1 className="ul-admin-title mb-1">
            {application.profile?.business_name}
          </h1>
          <p className="text-muted mb-0">
            {application.event?.title} · {application.profile?.contact_name} ·{" "}
            {application.profile?.email}
          </p>
        </div>
        <span className={`badge bg-${meta.tone} fs-6`}>{meta.label}</span>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}
      {notice && <div className="alert alert-success">{notice}</div>}

      <div className="row g-4">
        <div className="col-lg-7">
          <h2 className="ul-admin-subtitle">Answers</h2>

          {application.submission?.answers?.length ? (
            <dl>
              {application.submission.answers.map((a) => (
                <div key={a.field_slug} className="mb-3">
                  <dt className="text-muted small">{a.field_label}</dt>
                  <dd className="mb-0"><AnswerValue answer={a} /></dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="text-muted">No answers recorded.</p>
          )}

          <h2 className="ul-admin-subtitle mt-4">Decision history</h2>

          <ul className="list-group">
            {(application.transitions ?? []).map((t) => (
              <li className="list-group-item" key={t.id}>
                <div className="d-flex justify-content-between">
                  <span>
                    {t.from_status ? `${t.from_status} → ` : ""}
                    <strong>{t.to_status}</strong>
                  </span>
                  <span className="text-muted small">
                    {t.created_at
                      ? new Date(t.created_at).toLocaleString()
                      : ""}
                  </span>
                </div>
                <div className="text-muted small">
                  {t.actor_name ?? t.actor_type}
                </div>
                {t.note && <div className="small mt-1">{t.note}</div>}
              </li>
            ))}
          </ul>
        </div>

        <div className="col-lg-5">
          <h2 className="ul-admin-subtitle">Decision</h2>

          <div className="d-flex flex-wrap gap-2 mb-4">
            {application.status === "submitted" && (
              <button
                type="button"
                className="ul-btn ul-btn--sm ul-btn--outline"
                disabled={busy}
                onClick={() => move("under_review")}
              >
                Start review
              </button>
            )}

            {["submitted", "under_review", "waitlisted"].includes(
              application.status
            ) && (
              <>
                <Link
                  href={`/admin/vendor-applications?event_id=${application.event_id}`}
                  className="ul-btn ul-btn--sm"
                >
                  Accept from the list
                </Link>
                <button
                  type="button"
                  className="ul-btn ul-btn--sm ul-btn--outline"
                  disabled={busy}
                  onClick={() => move("waitlisted")}
                >
                  Waitlist
                </button>
                <button
                  type="button"
                  className="ul-btn ul-btn--sm ul-btn--outline"
                  disabled={busy}
                  onClick={() => {
                    const note = window.prompt(
                      "Reason to SHARE with the vendor (leave blank to send the standard message). Your internal notes are never sent."
                    );
                    if (note === null) return;
                    move("rejected", note || undefined);
                  }}
                >
                  Decline
                </button>
              </>
            )}

            {owes && (
              <button
                type="button"
                className="ul-btn ul-btn--sm"
                disabled={busy}
                onClick={markPaid}
              >
                Mark as paid
              </button>
            )}

            {application.status === "paid" && (
              <button
                type="button"
                className="ul-btn ul-btn--sm"
                disabled={busy}
                onClick={() => move("confirmed")}
              >
                Confirm for market day
              </button>
            )}
          </div>

          <h2 className="ul-admin-subtitle">Fee</h2>
          <p>
            {application.fee
              ? formatFee(application.fee, application.fee_currency)
              : "Not yet quoted"}
            {application.fee_override_amount && (
              <span className="text-muted small d-block">
                Tier price {formatFee(application.fee_amount, application.fee_currency)} ·{" "}
                {application.fee_note}
              </span>
            )}
          </p>

          <h2 className="ul-admin-subtitle mt-4">Details</h2>

          <div className="mb-3">
            <label className="form-label">Stall number</label>
            <input
              className="form-control"
              value={stallNumber}
              onChange={(e) => setStallNumber(e.target.value)}
            />
          </div>

          <div className="mb-3">
            <label className="form-label">
              Internal notes{" "}
              <span className="text-muted small">— never shown to the vendor</span>
            </label>
            <textarea
              className="form-control"
              rows={4}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <button
            type="button"
            className="ul-btn ul-btn--sm"
            disabled={busy}
            onClick={saveFields}
          >
            Save
          </button>
        </div>
      </div>

      <Link
        href="/admin/vendor-applications"
        className="ul-btn ul-btn--sm ul-btn--outline mt-4"
      >
        Back to applications
      </Link>
    </>
  );
}
