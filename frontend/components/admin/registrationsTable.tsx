"use client";

import { Fragment, useEffect, useState } from "react";
import { admin, type Registration } from "@/utils/api";
import { formatShortDate } from "@/utils/format";
import Pager from "./pager";
import AnswerValue from "@/components/admin/answerValue";

type Props = {
  /** When set, shows registrants for a single event; otherwise, all events. */
  slug?: string;
  title?: string;
};

export default function RegistrationsTable({ slug, title }: Props) {
  const [rows, setRows] = useState<Registration[]>([]);
  const [page, setPage] = useState(1);
  // The backend paginates at 30; these mirror what it reported for this page.
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadedPage, setLoadedPage] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [openId, setOpenId] = useState<number | null>(null);

  // Switching between "all events" and one event would otherwise land on
  // whatever page the previous list was on, which may not exist in the new one.
  // Reset during render rather than in an effect, so the fetch below never
  // fires once for the stale page and again for page 1.
  const [lastSlug, setLastSlug] = useState(slug);
  if (slug !== lastSlug) {
    setLastSlug(slug);
    setPage(1);
  }

  useEffect(() => {
    let active = true;
    const req = slug
      ? admin.registrations.forEvent(slug, page)
      : admin.registrations.all(page);
    req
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
      .catch(() => active && setError("Failed to load registrations."))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [slug, page]);

  /** True while the visible rows still belong to a different page. */
  const fetching = loading || loadedPage !== page;

  // Walks every page before building the file. Exporting only the rows on
  // screen would quietly hand the admin 30 of 70+ registrants.
  const exportCsv = async () => {
    setExporting(true);
    try {
      const all: Registration[] = [];
      for (let p = 1; p <= lastPage; p++) {
        const res = slug
          ? await admin.registrations.forEvent(slug, p)
          : await admin.registrations.all(p);
        all.push(...res.data);
      }
      downloadCsv(all);
    } catch {
      setError("Failed to export registrations.");
    } finally {
      setExporting(false);
    }
  };

  const downloadCsv = (source: Registration[]) => {
    // One column per registration-form question, in the order first seen,
    // so a question the admin added shows up in the export too.
    const fixed = new Set(["name", "email", "phone", "notes"]);
    const extra: { slug: string; label: string }[] = [];
    for (const r of source) {
      for (const a of r.answers ?? []) {
        if (!fixed.has(a.field_slug) && !extra.some((x) => x.slug === a.field_slug)) {
          extra.push({ slug: a.field_slug, label: a.field_label });
        }
      }
    }

    const header = [
      "Name",
      "Email",
      "Phone",
      "Event",
      "Registered",
      "Notes",
      ...extra.map((x) => x.label),
    ];
    const lines = source.map((r) =>
      [
        r.name,
        r.email,
        r.phone ?? "",
        r.event?.title ?? "",
        r.created_at ?? "",
        (r.notes ?? "").replace(/[\r\n,]+/g, " "),
        ...extra.map(
          (x) =>
            (r.answers ?? []).find((a) => a.field_slug === x.slug)?.display ?? ""
        ),
      ]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(",")
    );
    const csv = [header.join(","), ...lines].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `registrations${slug ? `-${slug}` : ""}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Only the first load blanks the card. Paging keeps the table on screen so
  // the page doesn't collapse and jump under the admin on every click.
  if (loading && rows.length === 0) return <p>Loading registrations…</p>;
  if (error && rows.length === 0)
    return <p style={{ color: "var(--ttRed)" }}>{error}</p>;

  return (
    <div className="ul-admin-card">
      <div className="ul-admin-header">
        <h1>{title ?? "Registrations"}</h1>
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
        <div className="ul-admin-empty">
          <div className="icon">
            <i className="bi bi-people" aria-hidden="true" />
          </div>
          <h3>No registrations yet</h3>
          <p>
            When someone signs up for an event they appear here, and you can
            export the whole list as a spreadsheet.
          </p>
        </div>
      ) : (
        <div className="ul-admin-table-wrapper">
          <table className="ul-admin-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Phone</th>
                {!slug && <th>Event</th>}
                <th>Registered</th>
                <th>Confirmed?</th>
                <th>Answers</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <Fragment key={r.id}>
                <tr>
                  <td data-label="Name">{r.name}</td>
                  {/* title= so an address clipped by the ellipsis is still
                      readable on hover rather than lost. */}
                  <td data-label="Email" className="ul-cell-tight" title={r.email}>
                    {r.email}
                  </td>
                  <td data-label="Phone" className="ul-cell-muted">
                    {r.phone ?? "—"}
                  </td>
                  {!slug && (
                    <td
                      data-label="Event"
                      className="ul-cell-tight"
                      title={r.event?.title ?? ""}
                    >
                      {r.event?.title ?? "—"}
                    </td>
                  )}
                  <td data-label="Registered" className="ul-cell-muted">
                    {formatShortDate(r.created_at)}
                  </td>
                  <td data-label="Confirmed">
                    {r.confirmation_email_sent_at ? (
                      <span className="ul-badge ul-badge--published">Sent</span>
                    ) : (
                      <span className="ul-badge ul-badge--draft">Pending</span>
                    )}
                  </td>
                  <td data-label="Answers">
                    {(r.answers ?? []).length > 0 ? (
                      <button
                        type="button"
                        className="koje-linklike"
                        aria-expanded={openId === r.id}
                        onClick={() => setOpenId(openId === r.id ? null : r.id)}
                      >
                        {openId === r.id ? "Hide" : "View"}
                      </button>
                    ) : (
                      <span className="ul-cell-muted">—</span>
                    )}
                  </td>
                </tr>
                {openId === r.id && (
                  <tr className="koje-answers-row">
                    <td colSpan={slug ? 6 : 7}>
                      <dl className="koje-answers">
                        {(r.answers ?? []).map((a) => (
                          <div key={a.field_slug}>
                            <dt>{a.field_label}</dt>
                            <dd><AnswerValue answer={a} /></dd>
                          </div>
                        ))}
                      </dl>
                    </td>
                  </tr>
                )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Pager
        page={page}
        lastPage={lastPage}
        total={total}
        label="registrations"
        busy={fetching}
        onChange={setPage}
      />
    </div>
  );
}
