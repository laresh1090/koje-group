"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ApiError,
  vendor,
  vendorExtras,
  type VendorApplication,
  type VendorChecklistItem,
} from "@/utils/api";
import {
  formatFee,
  vendorNextAction,
  vendorStatusMeta,
} from "@/utils/vendorStatus";
import VendorProgressTracker from "./vendorProgressTracker";
import VendorChecklist from "./vendorChecklist";
import AnswerValue from "@/components/admin/answerValue";

/**
 * One application, in full.
 *
 * Two-column detail layout in the shape of new/event-details.html: the body on
 * the left, a summary card on the right.
 */
export default function VendorApplicationDetail({ id }: { id: number }) {
  const [application, setApplication] = useState<VendorApplication | null>(null);
  const [checklist, setChecklist] = useState<VendorChecklistItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [paying, setPaying] = useState(false);

  const load = useCallback(async () => {
    try {
      // The checklist is computed server-side, so it is fetched rather than
      // derived here — one definition of "paid up", not two.
      const [res, list] = await Promise.all([
        vendor.applications.show(id),
        vendorExtras.checklist(id),
      ]);
      setApplication(res.data);
      setChecklist(list.data);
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
    // Named `timer`, not `id` — the component already has an `id` prop and
    // shadowing it here would be a trap for the next reader.
    const timer = setTimeout(load, 0);
    return () => clearTimeout(timer);
  }, [load]);

  const pay = async () => {
    if (!application) return;
    setPaying(true);
    try {
      const res = await vendor.payments.start(application.id);
      window.location.href = res.data.authorization_url;
    } catch (e) {
      setError(
        e instanceof ApiError ? e.message : "We could not start that payment."
      );
      setPaying(false);
    }
  };

  if (loading) {
    return (
      <section className="ul-section-spacing">
        <div className="ul-container">
          <p>Loading…</p>
        </div>
      </section>
    );
  }

  if (error || !application) {
    return (
      <section className="ul-section-spacing">
        <div className="ul-container">
          <div className="alert alert-danger">
            {error ?? "That application is not available."}
          </div>
          <Link href="/vendor" className="ul-btn">
            Back to dashboard
          </Link>
        </div>
      </section>
    );
  }

  const meta = vendorStatusMeta(application.status);
  const owesMoney =
    (application.status === "accepted" ||
      application.status === "awaiting_payment") &&
    Boolean(application.fee);

  return (
    <section className="ul-section-spacing">
      <div className="ul-container">
        {/* A terminal outcome is stated plainly above the tracker, which greys
            out rather than implying the vendor is still moving forward. */}
        {meta.isTerminal && (
          <div className="alert alert-secondary" role="status">
            <strong>{meta.label}.</strong> {vendorNextAction(application.status)}
          </div>
        )}

        <div className="mb-5">
          <VendorProgressTracker status={application.status} />
        </div>

        <div className="row ul-bs-row gy-4">
          <div className="col-lg-7">
            <h2 className="ul-section-title mb-1">
              {application.event?.title ?? "Edition"}
            </h2>
            <p className="ul-vendor-due mb-4">
              {application.profile?.business_name}
            </p>

            <div className="ul-vendor-card mb-4">
              <h3 className="ul-service-title mb-3">Your answers</h3>

              {application.submission?.answers?.length ? (
                <dl className="mb-0">
                  {application.submission.answers.map((a) => (
                    <div key={a.field_slug} className="mb-3">
                      <dt className="ul-vendor-due">{a.field_label}</dt>
                      <dd className="mb-0"><AnswerValue answer={a} /></dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p className="mb-0 ul-vendor-due">
                  No answers recorded for this application.
                </p>
              )}
            </div>

            <h3 className="ul-section-title mb-3">Your checklist</h3>
            <VendorChecklist items={checklist} />
          </div>

          <div className="col-lg-5">
            <div className="ul-vendor-card ul-vendor-card--accent">
              <span className={`ul-vendor-status bg-${meta.tone} text-white`}>
                {meta.label}
              </span>

              <p className="mt-3 mb-3">{vendorNextAction(application.status)}</p>

              {application.fee && (
                <>
                  <div className="ul-vendor-fee">
                    {formatFee(application.fee, application.fee_currency)}
                  </div>
                  {application.fee_note && (
                    <p className="ul-vendor-due">{application.fee_note}</p>
                  )}
                </>
              )}

              {application.payment_due_at && owesMoney && (
                <div
                  className={
                    "ul-vendor-due mb-3" +
                    (application.is_payment_overdue
                      ? " ul-vendor-due--overdue"
                      : "")
                  }
                >
                  {application.is_payment_overdue
                    ? "The payment deadline has passed. Please contact us."
                    : `Pay by ${new Date(
                        application.payment_due_at
                      ).toLocaleDateString(undefined, {
                        day: "numeric",
                        month: "long",
                        year: "numeric",
                      })}`}
                </div>
              )}

              {owesMoney && !application.is_payment_overdue && (
                <button
                  type="button"
                  className="ul-btn w-100"
                  disabled={paying}
                  onClick={pay}
                >
                  {paying ? "Opening…" : "Pay participation fee"}
                </button>
              )}

              <hr />

              <dl className="mb-0">
                {application.assigned_stall_type && (
                  <div className="mb-2">
                    <dt className="ul-vendor-due">Stall</dt>
                    <dd className="mb-0">
                      {application.assigned_stall_type.name}
                    </dd>
                  </div>
                )}
                {application.stall_number && (
                  <div className="mb-2">
                    <dt className="ul-vendor-due">Stall number</dt>
                    <dd className="mb-0">{application.stall_number}</dd>
                  </div>
                )}
                {application.submitted_at && (
                  <div className="mb-2">
                    <dt className="ul-vendor-due">Submitted</dt>
                    <dd className="mb-0">
                      {new Date(application.submitted_at).toLocaleDateString()}
                    </dd>
                  </div>
                )}
              </dl>
            </div>

            <Link href="/vendor" className="ul-btn mt-3">
              Back to dashboard
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
