"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  admin,
  CAMPAIGN_AUDIENCE_LABELS,
  type Campaign,
  type CampaignStatus,
} from "@/utils/api";
import { successToast, errorAlert } from "@/utils/alert";
import { formatShortDate, formatShortDateTime } from "@/utils/format";
import Pager from "./pager";

const STATUS_BADGE: Record<CampaignStatus, string> = {
  draft: "ul-badge--draft",
  scheduled: "ul-badge--scheduled",
  queued: "ul-badge--draft",
  sending: "ul-badge--draft",
  sent: "ul-badge--published",
  failed: "ul-badge--draft",
};

export default function CampaignsTable() {
  const [rows, setRows] = useState<Campaign[]>([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadedPage, setLoadedPage] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    admin.campaigns
      .list(page)
      .then((res) => {
        if (!active) return;
        setRows(res.data);
        setLastPage(res.meta.last_page);
        setTotal(res.meta.total);
        setError(null);
        // Tracked separately from `page` so the pager can tell "showing this
        // page" from "still fetching it" without a synchronous setState.
        setLoadedPage(page);
      })
      .catch(() => active && setError("Failed to load campaigns."))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [page]);

  /** True while the visible rows still belong to a different page. */
  const fetching = loading || loadedPage !== page;

  const handleDelete = async (campaign: Campaign) => {
    if (!window.confirm(`Delete "${campaign.subject}"? This cannot be undone.`))
      return;
    setDeleting(campaign.id);
    try {
      await admin.campaigns.remove(campaign.id);
      setRows((prev) => prev.filter((c) => c.id !== campaign.id));
      successToast("Campaign deleted");
    } catch {
      errorAlert("Could not delete the campaign", "Please try again.");
    } finally {
      setDeleting(null);
    }
  };

  // Only the first load blanks the card. Paging keeps the table on screen so
  // the page doesn't collapse and jump under the admin on every click.
  if (loading && rows.length === 0) return <p>Loading campaigns…</p>;
  if (error && rows.length === 0)
    return <p style={{ color: "var(--ttRed)" }}>{error}</p>;

  return (
    <div className="ul-admin-card">
      <div className="ul-admin-header">
        <h1>Campaigns</h1>
        <Link href="/admin/campaigns/new" className="ul-btn ul-btn--sm">
          + New Campaign
        </Link>
      </div>

      {error && rows.length > 0 && (
        <p style={{ color: "var(--ttRed)" }}>{error}</p>
      )}

      {rows.length === 0 ? (
        <p>No campaigns yet. Create your first email blast.</p>
      ) : (
        <div className="ul-admin-table-wrapper">
          <table className="ul-admin-table">
            <thead>
              <tr>
                <th>Subject</th>
                <th>Audience</th>
                <th>Status</th>
                <th>Recipients</th>
                <th>Sent / Scheduled</th>
                <th>Created</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.id}>
                  <td
                    data-label="Subject"
                    className="ul-cell-tight"
                    title={c.subject}
                  >
                    <strong>{c.subject}</strong>
                  </td>
                  <td data-label="Audience">
                    {CAMPAIGN_AUDIENCE_LABELS[c.audience]}
                  </td>
                  <td data-label="Status">
                    <span className={`ul-badge ${STATUS_BADGE[c.status]}`}>
                      {c.status}
                    </span>
                    {c.is_paused && (
                      <span
                        className="ul-badge ul-badge--draft"
                        style={{ marginLeft: 4 }}
                      >
                        paused
                      </span>
                    )}
                    {c.recurrence !== "none" && (
                      <span
                        className="ul-badge ul-badge--scheduled"
                        style={{ marginLeft: 4 }}
                        title={`Repeats ${c.recurrence} · sent ${c.runs_count} time(s)`}
                      >
                        ↻ {c.recurrence}
                      </span>
                    )}
                  </td>
                  <td data-label="Recipients" className="ul-cell-muted">
                    {c.recipient_count}
                  </td>
                  <td data-label="Sent / Scheduled" className="ul-cell-muted">
                    {c.status === "sent"
                      ? `${c.sent_count}${c.failed_count ? ` (${c.failed_count} failed)` : ""}`
                      : c.status === "scheduled" && c.scheduled_at
                        ? formatShortDateTime(c.scheduled_at)
                        : "—"}
                  </td>
                  <td data-label="Created" className="ul-cell-muted">
                    {formatShortDate(c.created_at)}
                  </td>
                  <td data-label="Actions">
                    <div className="ul-admin-actions">
                      <Link
                        href={`/admin/campaigns/${c.id}`}
                        className="ul-btn ul-btn--sm ul-btn--outline"
                      >
                        {c.status === "draft" || c.status === "scheduled"
                          ? "Edit / Send"
                          : "View"}
                      </Link>
                      <button
                        type="button"
                        className="ul-btn ul-btn--sm ul-btn--danger"
                        disabled={deleting === c.id}
                        onClick={() => handleDelete(c)}
                      >
                        {deleting === c.id ? "…" : "Delete"}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Pager
        page={page}
        lastPage={lastPage}
        total={total}
        label="campaigns"
        busy={fetching}
        onChange={setPage}
      />
    </div>
  );
}
