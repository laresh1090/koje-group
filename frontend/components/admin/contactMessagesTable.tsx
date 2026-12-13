"use client";

import { useEffect, useState } from "react";
import { admin, type ContactMessage } from "@/utils/api";
import { formatShortDate } from "@/utils/format";
import Pager from "./pager";

export default function ContactMessagesTable() {
  const [rows, setRows] = useState<ContactMessage[]>([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadedPage, setLoadedPage] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [openId, setOpenId] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    admin
      .contactMessages(page)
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
      .catch(() => active && setError("Failed to load messages."))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [page]);

  /** True while the visible rows still belong to a different page. */
  const fetching = loading || loadedPage !== page;

  // Walks every page before building the file. Exporting only the rows on
  // screen would quietly hand the admin 15 of however many messages exist.
  const exportCsv = async () => {
    setExporting(true);
    try {
      const all: ContactMessage[] = [];
      for (let p = 1; p <= lastPage; p++) {
        const res = await admin.contactMessages(p);
        all.push(...res.data);
      }
      downloadCsv(all);
    } catch {
      setError("Failed to export messages.");
    } finally {
      setExporting(false);
    }
  };

  const downloadCsv = (source: ContactMessage[]) => {
    const header = ["Name", "Email", "Subject", "Received", "Message"];
    const lines = source.map((r) =>
      [
        r.name,
        r.email,
        r.subject ?? "",
        r.created_at ?? "",
        r.message.replace(/[\r\n]+/g, " "),
      ]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(",")
    );
    const csv = [header.join(","), ...lines].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "contact-messages.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  // Only the first load blanks the card. Paging keeps the table on screen so
  // the page doesn't collapse and jump under the admin on every click.
  if (loading && rows.length === 0) return <p>Loading messages…</p>;
  if (error && rows.length === 0)
    return <p style={{ color: "var(--ttRed)" }}>{error}</p>;

  return (
    <div className="ul-admin-card">
      <div className="ul-admin-header">
        <h1>Contact Messages</h1>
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
        <p>No messages yet.</p>
      ) : (
        <div className="ul-admin-table-wrapper">
          <table className="ul-admin-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Subject</th>
                <th>Received</th>
                <th>Message</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td data-label="Name">{r.name}</td>
                  {/* title= so an address clipped by the ellipsis is still
                      readable on hover rather than lost. */}
                  <td data-label="Email" className="ul-cell-tight" title={r.email}>
                    <a href={`mailto:${r.email}`}>{r.email}</a>
                  </td>
                  <td
                    data-label="Subject"
                    className="ul-cell-tight"
                    title={r.subject ?? ""}
                  >
                    {r.subject ?? "—"}
                  </td>
                  <td data-label="Received" className="ul-cell-muted">
                    {formatShortDate(r.created_at)}
                  </td>
                  <td data-label="Message" style={{ maxWidth: 420 }}>
                    <span
                      style={{
                        display: "block",
                        whiteSpace: openId === r.id ? "pre-wrap" : "nowrap",
                        overflow: openId === r.id ? "visible" : "hidden",
                        textOverflow: "ellipsis",
                      }}
                      title={r.message}
                    >
                      {r.message}
                    </span>
                    {r.message.length > 60 && (
                      <button
                        type="button"
                        className="ul-btn ul-btn--sm ul-btn--outline"
                        style={{ marginTop: "0.4rem" }}
                        onClick={() => setOpenId(openId === r.id ? null : r.id)}
                      >
                        {openId === r.id ? "Show less" : "Read more"}
                      </button>
                    )}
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
        label="messages"
        busy={fetching}
        onChange={setPage}
      />
    </div>
  );
}
