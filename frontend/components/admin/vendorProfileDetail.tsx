"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ApiError, adminVendors, type VendorProfile } from "@/utils/api";
import { formatFee, vendorStatusMeta } from "@/utils/vendorStatus";
import StatTile, { StatGrid } from "./statTile";

type History = {
  total_applications: number;
  total_confirmed: number;
  acceptance_rate: number | null;
  paid_by_currency: Record<string, number>;
  last_participation: string | null;
  editions: { event: string; starts_at: string | null }[];
};

/**
 * One business, and its whole history with Koje.
 *
 * The "preferred" flag is an explicit admin judgement, not a computed score.
 * A stored rating on a named small business is a reputation system that
 * outlives the context it was written in and gets read as objective; a flag,
 * plus free-text notes, carries the same operational value and is honestly what
 * it is — an opinion.
 */
export default function VendorProfileDetail({ slug }: { slug: string }) {
  const [profile, setProfile] = useState<VendorProfile | null>(null);
  const [history, setHistory] = useState<History | null>(null);
  const [notes, setNotes] = useState("");
  const [preferred, setPreferred] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [p, h] = await Promise.all([
        adminVendors.profiles.show(slug),
        adminVendors.profiles.history(slug),
      ]);
      setProfile(p.data);
      setNotes(p.data.internal_notes ?? "");
      setPreferred(Boolean(p.data.is_preferred));
      setHistory(h.data);
      setError(null);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "We could not load that vendor.");
    } finally {
      setLoading(false);
    }
  }, [slug]);

  // Deferred by a tick: React 19 treats a synchronous setState inside an effect
  // as a cascading render. Same shape the existing admin tables use.
  useEffect(() => {
    const id = setTimeout(load, 0);
    return () => clearTimeout(id);
  }, [load]);

  const save = async () => {
    try {
      await adminVendors.profiles.update(slug, {
        internal_notes: notes,
        is_preferred: preferred,
      });
      setNotice("Saved.");
    } catch (e) {
      setError(
        e instanceof ApiError ? (e.firstError() ?? e.message) : "That failed."
      );
    }
  };

  if (loading) return <p>Loading…</p>;
  if (!profile) {
    return (
      <>
        <div className="alert alert-danger">{error ?? "Not found."}</div>
        <Link href="/admin/vendors" className="ul-btn ul-btn--sm">
          Back
        </Link>
      </>
    );
  }

  return (
    <>
      <h1 className="ul-admin-title mb-1">{profile.business_name}</h1>
      <p className="text-muted">
        {profile.contact_name} · {profile.email}
        {profile.phone ? ` · ${profile.phone}` : ""}
      </p>

      {error && <div className="alert alert-danger">{error}</div>}
      {notice && <div className="alert alert-success">{notice}</div>}

      <div className="row g-4">
        <div className="col-lg-7">
          <h2 className="ul-admin-subtitle">History</h2>

          {history && (
            <StatGrid>
              <StatTile
                label="Applications"
                value={history.total_applications}
                icon="bi-file-earmark-text"
                tone="brand"
              />
              <StatTile
                label="Traded"
                value={history.total_confirmed}
                icon="bi-patch-check"
                tone="good"
              />
              <StatTile
                label="Accepted"
                value={
                  history.acceptance_rate === null
                    ? "—"
                    : `${history.acceptance_rate}%`
                }
                icon="bi-percent"
                tone="neutral"
                note={`${history.total_confirmed} of ${history.total_applications}`}
              />
              <StatTile
                label="Last traded"
                value={
                  history.last_participation
                    ? new Date(history.last_participation).toLocaleDateString()
                    : "Never"
                }
                icon="bi-calendar-check"
                tone="neutral"
              />
            </StatGrid>
          )}

          {/* Grouped by currency, never summed across — the rule the donations
              ledger already follows. */}
          {history && Object.keys(history.paid_by_currency).length > 0 && (
            <p>
              Paid:{" "}
              {Object.entries(history.paid_by_currency)
                .map(([currency, total]) => formatFee(total, currency))
                .join(" · ")}
            </p>
          )}

          <h2 className="ul-admin-subtitle mt-4">Applications</h2>

          <ul className="list-group">
            {(profile.applications ?? []).map((a) => {
              const meta = vendorStatusMeta(a.status);
              return (
                <li className="list-group-item" key={a.id}>
                  <div className="d-flex justify-content-between align-items-center gap-2">
                    <div>
                      <strong>{a.event?.title ?? "Edition"}</strong>
                      <div className="text-muted small">
                        {a.fee ? formatFee(a.fee, a.fee_currency) : "No fee"}
                      </div>
                    </div>
                    <div className="d-flex align-items-center gap-2">
                      <span className={`badge bg-${meta.tone}`}>{meta.label}</span>
                      <Link
                        href={`/admin/vendor-applications/${a.id}`}
                        className="ul-btn ul-btn--sm ul-btn--outline"
                      >
                        Open
                      </Link>
                    </div>
                  </div>
                </li>
              );
            })}
            {(profile.applications ?? []).length === 0 && (
              <li className="list-group-item">No applications yet.</li>
            )}
          </ul>
        </div>

        <div className="col-lg-5">
          <h2 className="ul-admin-subtitle">Business</h2>

          <dl>
            <dt className="text-muted small">Category</dt>
            <dd>{profile.category ?? "—"}</dd>

            <dt className="text-muted small">Location</dt>
            <dd>{profile.location ?? "—"}</dd>

            <dt className="text-muted small">Instagram</dt>
            <dd>{profile.instagram ?? "—"}</dd>

            <dt className="text-muted small">Website</dt>
            <dd>{profile.website ?? "—"}</dd>

            <dt className="text-muted small">Public directory</dt>
            <dd>{profile.is_public ? "Opted in" : "Not listed"}</dd>
          </dl>

          {profile.description && (
            <>
              <h2 className="ul-admin-subtitle">About</h2>
              <p>{profile.description}</p>
            </>
          )}

          <h2 className="ul-admin-subtitle mt-4">Internal</h2>

          <div className="form-check mb-3">
            <input
              className="form-check-input"
              type="checkbox"
              id="vendor-preferred"
              checked={preferred}
              onChange={(e) => setPreferred(e.target.checked)}
            />
            <label className="form-check-label" htmlFor="vendor-preferred">
              Preferred vendor
            </label>
          </div>

          <div className="mb-3">
            <label className="form-label">
              Notes{" "}
              <span className="text-muted small">— never shown to the vendor</span>
            </label>
            <textarea
              className="form-control"
              rows={5}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <button type="button" className="ul-btn ul-btn--sm" onClick={save}>
            Save
          </button>
        </div>
      </div>

      <Link href="/admin/vendors" className="ul-btn ul-btn--sm ul-btn--outline mt-4">
        Back to vendors
      </Link>
    </>
  );
}
