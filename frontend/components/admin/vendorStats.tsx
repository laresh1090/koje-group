"use client";

import { useCallback, useEffect, useState } from "react";
import { ApiError, adminCommandCentre, type VendorStats } from "@/utils/api";
import StatTile, { StatGrid } from "./statTile";

/**
 * The numbers behind a sponsorship conversation.
 *
 * Every figure is a query over data Phase 1 already stored — the point of
 * storing it properly was never a dashboard, it was being able to answer these
 * at all.
 */
export default function VendorStatsPanel() {
  const [data, setData] = useState<VendorStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await adminCommandCentre.vendorStats();
      setData(res.data);
      setError(null);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "We could not load the stats.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(load, 0);
    return () => clearTimeout(timer);
  }, [load]);

  if (loading) return <p>Loading…</p>;
  if (error || !data) {
    return <div className="alert alert-danger">{error ?? "Not available."}</div>;
  }

  return (
    <>
      <StatGrid>
        <StatTile
          label="Businesses registered"
          value={data.total_businesses}
          icon="bi-shop"
          tone="brand"
        />
        <StatTile
          label="Have traded with us"
          value={data.businesses_traded}
          icon="bi-check-circle"
          tone="good"
          note="Paid and confirmed at least once"
        />
        <StatTile
          label="Came back"
          value={data.returning_rate === null ? "—" : `${data.returning_rate}%`}
          icon="bi-arrow-repeat"
          tone="good"
          note={`${data.returning_businesses} of ${data.businesses_traded}`}
        />
        <StatTile
          label="Applications, all time"
          value={data.total_applications}
          icon="bi-file-earmark-text"
          tone="neutral"
        />
      </StatGrid>

      <h2 className="ul-admin-subtitle">Categories represented</h2>

      <div className="ul-admin-table-wrapper">
        <table className="ul-admin-table">
          <tbody>
            {Object.entries(data.by_category).map(([category, count]) => (
              <tr key={category}>
                <td>{category || "Uncategorised"}</td>
                <td className="text-end">{count}</td>
              </tr>
            ))}
            {Object.keys(data.by_category).length === 0 && (
              <tr>
                <td>No businesses yet.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <h2 className="ul-admin-subtitle">Editions per business</h2>

      <div className="ul-admin-table-wrapper">
        <table className="ul-admin-table">
          <thead>
            <tr>
              <th>Editions traded</th>
              <th className="text-end">Businesses</th>
            </tr>
          </thead>
          <tbody>
            {Object.entries(data.editions_per_vendor).map(([editions, count]) => (
              <tr key={editions}>
                <td>{editions}</td>
                <td className="text-end">{count}</td>
              </tr>
            ))}
            {Object.keys(data.editions_per_vendor).length === 0 && (
              <tr>
                <td colSpan={2}>Nobody has traded yet.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
