"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ApiError,
  vendorExtras,
  type VendorDashboard as DashboardData,
} from "@/utils/api";

/**
 * The businesses on this account.
 *
 * A vendor is a business, not a person — one person may run two, which is why
 * this is a list rather than a single profile page. See D1 in the plan.
 */
export default function VendorProfilesList() {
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
        e instanceof ApiError ? e.message : "We could not load your businesses."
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

  const profiles = data?.profiles ?? [];

  return (
    <>
      <header className="koje-page-head">
        <div className="koje-page-head-row">
          <div>
            <h1 className="koje-page-welcome">My businesses</h1>
            <p className="koje-page-head-sub">
              Your details carry over to every market you apply to.
            </p>
          </div>

          {profiles.length > 0 && (
            <Link href="/vendor/profiles/new" className="ul-btn ul-btn--sm">
              Add a business
            </Link>
          )}
        </div>
      </header>

      {error && (
        <div className="alert alert-danger" role="alert">
          {error}
        </div>
      )}

      {profiles.length === 0 ? (
        <div className="koje-panel koje-empty">
          <i className="bi bi-shop" aria-hidden="true" />
          <h2>Add your business</h2>
          <p>
            Your business details — name, what you sell, how to reach you — are
            filled in once and reused on every application.
          </p>
          <Link href="/vendor/profiles/new" className="ul-btn">
            Add a business
          </Link>
        </div>
      ) : (
        <div className="koje-vgrid">
          {profiles.map((p) => (
            <div className="koje-panel" key={p.id}>
              <h2 className="koje-vrow-title">{p.business_name}</h2>
              <p className="koje-vrow-meta">{p.category ?? "Uncategorised"}</p>

              {p.description && (
                <p className="koje-vcard-body">{p.description}</p>
              )}

              <Link
                href={`/vendor/profiles/${p.slug}`}
                className="ul-btn ul-btn--sm ul-btn--outline"
              >
                Edit details
              </Link>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
