"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ApiError,
  vendor,
  vendorExtras,
  type VendorApplication,
  type VendorDashboard as DashboardData,
} from "@/utils/api";
import {
  formatFee,
  vendorNextAction,
  vendorStatusMeta,
} from "@/utils/vendorStatus";
import VendorProgressTracker from "./vendorProgressTracker";
import VendorChecklist from "./vendorChecklist";
import VendorResourceCentre from "./vendorResourceCentre";
import VendorEventGuide from "./vendorEventGuide";

/**
 * What a signed-in vendor sees: their businesses, their applications, the one
 * thing they should do next, and — once paid — the kit and the guide.
 *
 * Loaded in ONE request. This is the most-loaded authenticated page in the app
 * and five round trips on a mobile connection is a bad first impression.
 *
 * Rendered inside the dashboard shell (see vendorShell), so it draws no page
 * chrome of its own — no container, no section spacing, no breadcrumb.
 */
export default function VendorDashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [paying, setPaying] = useState(false);
  const [tab, setTab] = useState<"overview" | "resources" | "guide">("overview");

  const load = useCallback(async () => {
    try {
      const res = await vendorExtras.dashboard();
      setData(res.data);
      setError(null);
    } catch (e) {
      setError(
        e instanceof ApiError ? e.message : "We could not load your dashboard."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  // Deferred by a tick: React 19 treats a synchronous setState inside an effect
  // as a cascading render. Same shape the existing admin tables use.
  useEffect(() => {
    const timer = setTimeout(load, 0);
    return () => clearTimeout(timer);
  }, [load]);

  /**
   * Hands off to the provider. The outcome is decided server-side when the
   * callback page verifies — nothing here decides that a payment worked.
   */
  const pay = async (application: VendorApplication) => {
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
    return <p className="koje-page-head-sub">Loading your dashboard…</p>;
  }

  const profiles = data?.profiles ?? [];
  const applications = data?.applications ?? [];
  const current = data?.current ?? null;
  const meta = current ? vendorStatusMeta(current.status) : null;

  const owesMoney =
    current &&
    (current.status === "accepted" || current.status === "awaiting_payment") &&
    Boolean(current.fee);

  const unlocked =
    current?.status === "paid" || current?.status === "confirmed";

  return (
    <>
      <header className="koje-page-head">
        <h1 className="koje-page-welcome">Dashboard</h1>
        <p className="koje-page-head-sub">
          Where your applications stand, and what to do next.
        </p>
      </header>

      {error && (
          <div className="alert alert-danger" role="alert">
            {error}
          </div>
        )}

        {/* The single next action, at the top. Someone should know what is being
            asked of them without reading further. */}
        {current && meta && (
          <div className="koje-panel koje-panel--accent mb-4">
            <div className="d-flex flex-wrap align-items-center gap-3 justify-content-between">
              <div>
                <span className={`koje-vstatus koje-vstatus--${meta.tone}`}>
                  {meta.label}
                </span>
                <h2 className="koje-vrow-title mt-2 mb-1">
                  {current.profile?.business_name ?? "Your application"}
                </h2>
                <p className="mb-0">{vendorNextAction(current.status)}</p>
              </div>

              {owesMoney && (
                <div className="text-end">
                  <div className="ul-vendor-fee">
                    {formatFee(current.fee, current.fee_currency)}
                  </div>
                  {current.payment_due_at && (
                    <div
                      className={
                        "ul-vendor-due" +
                        (current.is_payment_overdue
                          ? " ul-vendor-due--overdue"
                          : "")
                      }
                    >
                      {current.is_payment_overdue
                        ? "Payment deadline has passed"
                        : `Pay by ${new Date(
                            current.payment_due_at
                          ).toLocaleDateString(undefined, {
                            day: "numeric",
                            month: "long",
                            year: "numeric",
                          })}`}
                    </div>
                  )}
                  <button
                    type="button"
                    className="ul-btn mt-2"
                    disabled={paying}
                    onClick={() => pay(current)}
                  >
                    {paying ? "Opening…" : "Pay participation fee"}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Where they are in the same five steps the public page promised. */}
        {current && (
          <div className="mb-4">
            <VendorProgressTracker status={current.status} compact />
          </div>
        )}

        {/* Tabs appear only once there is an application to hang them off. */}
        {current && (
          <ul className="nav nav-tabs mb-4">
            {(
              [
                ["overview", "Overview"],
                ["resources", "Marketing kit"],
                ["guide", "Event guide"],
              ] as const
            ).map(([key, label]) => (
              <li className="nav-item" key={key}>
                <button
                  type="button"
                  className={`nav-link${tab === key ? " active" : ""}`}
                  onClick={() => setTab(key)}
                >
                  {label}
                  {!unlocked && key !== "overview" && (
                    <i className="bi bi-lock ms-1" aria-hidden="true" />
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}

        {current && tab === "resources" && (
          <VendorResourceCentre
            applicationId={current.id}
            resources={data?.resources ?? []}
            unlocked={unlocked}
          />
        )}

        {current && tab === "guide" && data?.guide && (
          <VendorEventGuide
            applicationId={current.id}
            guide={data.guide}
            agreementAccepted={Boolean(current.agreement_accepted_at)}
            onAccepted={load}
          />
        )}

        {(!current || tab === "overview") && (
          <div className="row ul-bs-row gy-4">
            <div className="col-lg-7">
              <h3 className="koje-vsection">My applications</h3>

              {applications.length === 0 ? (
                <div className="koje-panel">
                  <p className="mb-3">You have not applied to an edition yet.</p>
                  <Link href="/vendors" className="ul-btn">
                    See the current edition
                  </Link>
                </div>
              ) : (
                <div className="d-flex flex-column gap-3">
                  {applications.map((a) => {
                    const m = vendorStatusMeta(a.status);
                    return (
                      <Link
                        key={a.id}
                        href={`/vendor/applications/${a.id}`}
                        className="koje-panel koje-vrow"
                      >
                        <div className="d-flex justify-content-between align-items-start gap-3">
                          <div>
                            <h4 className="koje-vrow-title">
                              {a.event?.title ?? "Edition"}
                            </h4>
                            <p className="mb-0 ul-vendor-due">
                              {a.profile?.business_name}
                              {a.is_returning ? " · Returning vendor" : ""}
                            </p>
                          </div>
                          <span
                            className={`koje-vstatus koje-vstatus--${m.tone}`}
                          >
                            {m.label}
                          </span>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="col-lg-5">
              <h3 className="koje-vsection">My businesses</h3>

              <div className="d-flex flex-column gap-3">
                {profiles.map((p) => (
                  <div className="koje-panel" key={p.id}>
                    <h4 className="koje-vrow-title">{p.business_name}</h4>
                    <p className="ul-vendor-due mb-2">
                      {p.category ?? "Uncategorised"}
                    </p>
                    <Link
                      href={`/vendor/profiles/${p.slug}`}
                      className="ul-btn ul-btn--sm"
                    >
                      Edit details
                    </Link>
                  </div>
                ))}

                <Link href="/vendor/profiles/new" className="ul-btn">
                  Add a business
                </Link>
              </div>

              {current && (
                <div className="mt-4">
                  <h3 className="koje-vsection">Your checklist</h3>
                  {/* Computed from state — see VendorChecklistBuilder. */}
                  <VendorChecklist items={data?.checklist ?? []} />
                </div>
              )}
            </div>
          </div>
        )}
    </>
  );
}
