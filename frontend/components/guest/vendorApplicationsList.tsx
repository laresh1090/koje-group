"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ApiError,
  vendorExtras,
  type VendorDashboard as DashboardData,
} from "@/utils/api";
import { formatFee, vendorNextAction, vendorStatusMeta } from "@/utils/vendorStatus";

/**
 * Every application this vendor has made, across every edition.
 *
 * Reads the same dashboard endpoint rather than adding a second one — it
 * already returns the full list, and a separate route would be one more thing
 * to keep in step for no new information.
 */
export default function VendorApplicationsList() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await vendorExtras.dashboard();
      setData(res.data);
      setError(null);
    } catch (e) {
      setError(
        e instanceof ApiError ? e.message : "We could not load your applications."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(load, 0);
    return () => clearTimeout(timer);
  }, [load]);

  if (loading) return <p className="koje-page-head-sub">Loading…</p>;

  const applications = data?.applications ?? [];

  return (
    <>
      <header className="koje-page-head">
        <h1 className="koje-page-welcome">Applications</h1>
        <p className="koje-page-head-sub">
          Every market you have applied to, and where each one stands.
        </p>
      </header>

      {error && (
        <div className="alert alert-danger" role="alert">
          {error}
        </div>
      )}

      {applications.length === 0 ? (
        <div className="koje-panel koje-empty">
          <i className="bi bi-file-earmark-text" aria-hidden="true" />
          <h2>No applications yet</h2>
          <p>
            When you apply to a market it appears here, so you can follow it
            from submitted through to your stall number.
          </p>
          <Link href="/vendors" className="ul-btn">
            Find a market
          </Link>
        </div>
      ) : (
        <div className="koje-vlist">
          {applications.map((a) => {
            const meta = vendorStatusMeta(a.status);

            return (
              <Link
                key={a.id}
                href={`/vendor/applications/${a.id}`}
                className="koje-panel koje-vrow"
              >
                <div className="koje-vrow-main">
                  <h2 className="koje-vrow-title">
                    {a.event?.title ?? "Edition"}
                  </h2>
                  <p className="koje-vrow-meta">
                    {a.profile?.business_name}
                    {a.is_returning ? " · Returning vendor" : ""}
                  </p>
                  <p className="koje-vrow-next">{vendorNextAction(a.status)}</p>
                </div>

                <div className="koje-vrow-side">
                  <span className={`koje-vstatus koje-vstatus--${meta.tone}`}>
                    {meta.label}
                  </span>
                  {a.fee && (
                    <span className="koje-vrow-fee">
                      {formatFee(a.fee, a.fee_currency)}
                    </span>
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}
