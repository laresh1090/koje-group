"use client";

import { useEffect, useState } from "react";
import { admin, type NewsletterSubscriber } from "@/utils/api";
import { formatShortDate } from "@/utils/format";
import Pager from "./pager";

export default function NewsletterTable() {
  const [rows, setRows] = useState<NewsletterSubscriber[]>([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadedPage, setLoadedPage] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    admin
      .newsletterSubscribers(page)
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
      .catch(() => active && setError("Failed to load subscribers."))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [page]);

  /** True while the visible rows still belong to a different page. */
  const fetching = loading || loadedPage !== page;

  // Walks every page before building the file. Exporting only the rows on
  // screen would quietly hand the admin 15 of however many subscribers exist.
  const exportCsv = async () => {
    setExporting(true);
    try {
      const all: NewsletterSubscriber[] = [];
      for (let p = 1; p <= lastPage; p++) {
        const res = await admin.newsletterSubscribers(p);
        all.push(...res.data);
      }
      downloadCsv(all);
    } catch {
      setError("Failed to export subscribers.");
    } finally {
      setExporting(false);
    }
  };

  const downloadCsv = (source: NewsletterSubscriber[]) => {
    const header = ["Email", "Subscribed", "Status"];
    const lines = source.map((r) =>
      [
        r.email,
        r.created_at ?? "",
        r.unsubscribed_at ? "Unsubscribed" : "Active",
      ]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(",")
    );
    const csv = [header.join(","), ...lines].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "newsletter-subscribers.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  // Only the first load blanks the card. Paging keeps the table on screen so
  // the page doesn't collapse and jump under the admin on every click.
  if (loading && rows.length === 0) return <p>Loading subscribers…</p>;
  if (error && rows.length === 0)
    return <p style={{ color: "var(--ttRed)" }}>{error}</p>;

  // Counted from the loaded rows, so it describes this page only — the full
  // total is in the pager below.
  const activeCount = rows.filter((r) => !r.unsubscribed_at).length;

  return (
    <div className="ul-admin-card">
      <div className="ul-admin-header">
        <h1>Newsletter Subscribers</h1>
        {total > 0 && (
          <button
            type="button"
            className="ul-btn ul-btn--sm ul-btn--outline"
            onClick={exportCsv}
            disabled={exporting}
          >
            {exporting ? "Preparing…" : `Export CSV (${total})`}
          </button>
        )}
      </div>

      {error && rows.length > 0 && (
        <p style={{ color: "var(--ttRed)" }}>{error}</p>
      )}

      {rows.length === 0 ? (
        <p>No one has subscribed yet.</p>
      ) : (
        <>
          <p style={{ color: "#888", marginBottom: "1rem" }}>
            {activeCount} active{" "}
            {activeCount === 1 ? "subscriber" : "subscribers"} on this page
            {rows.length !== activeCount && ` · ${rows.length - activeCount} unsubscribed`}
          </p>
          <div className="ul-admin-table-wrapper">
            <table className="ul-admin-table">
              <thead>
                <tr>
                  <th>Email</th>
                  <th>Subscribed</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    {/* title= so an address clipped by the ellipsis is still
                        readable on hover rather than lost. */}
                    <td
                      data-label="Email"
                      className="ul-cell-tight"
                      title={r.email}
                    >
                      {r.email}
                    </td>
                    <td data-label="Subscribed" className="ul-cell-muted">
                      {formatShortDate(r.created_at)}
                    </td>
                    <td data-label="Status">
                      {r.unsubscribed_at ? (
                        <span className="ul-badge ul-badge--draft">
                          Unsubscribed
                        </span>
                      ) : (
                        <span className="ul-badge ul-badge--published">
                          Active
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <Pager
        page={page}
        lastPage={lastPage}
        total={total}
        label="subscribers"
        busy={fetching}
        onChange={setPage}
      />
    </div>
  );
}
