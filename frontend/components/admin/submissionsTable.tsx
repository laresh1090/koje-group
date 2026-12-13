"use client";

import { useCallback, useEffect, useState } from "react";
import { admin, type FormSubmission } from "@/utils/api";
import { successToast, errorAlert } from "@/utils/alert";
import { formatShortDate } from "@/utils/format";
import { downloadAuthedFile } from "@/utils/download";
import SubmissionDetail from "./submissionDetail";
import Pager from "./pager";

type Props = {
  formKey: string;
  title: string;
  /** Volunteer applications are triaged; questionnaire responses are not. */
  showStatus?: boolean;
  emptyIcon: string;
  emptyTitle: string;
  emptyBody: string;
};

const STATUS_FILTERS = [
  { value: "", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "accepted", label: "Accepted" },
  { value: "declined", label: "Declined" },
];

/**
 * Responses to an admin-defined form.
 *
 * The table shows only what identifies a person; every answer they gave lives
 * in the detail drawer. Columns cannot be derived from the questions because
 * the admin can add as many as they like — a table that grew a column per
 * question would be unreadable by the third one.
 */
export default function SubmissionsTable({
  formKey,
  title,
  showStatus = false,
  emptyIcon,
  emptyTitle,
  emptyBody,
}: Props) {
  const [rows, setRows] = useState<FormSubmission[]>([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadedPage, setLoadedPage] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState<FormSubmission | null>(null);

  // A narrowed filter usually has fewer pages than the one before it, so page 5
  // may not exist any more. Reset during render rather than in an effect, so the
  // fetch below never fires once for the stale page and again for page 1.
  const [lastFilter, setLastFilter] = useState(`${status}|${search}`);
  const filter = `${status}|${search}`;
  if (filter !== lastFilter) {
    setLastFilter(filter);
    setPage(1);
  }

  const load = useCallback(
    () =>
      admin.submissions
        .list(formKey, {
          page,
          status: status || undefined,
          search: search || undefined,
        })
        .then((res) => {
          setRows(res.data);
          setLastPage(res.meta.last_page);
          setTotal(res.meta.total);
          setError(null);
          // Tracked separately from `page` so the pager can tell "showing this
          // page" from "still fetching it" without a synchronous setState.
          setLoadedPage(page);
        })
        .catch(() => setError("Failed to load responses."))
        .finally(() => setLoading(false)),
    [formKey, page, status, search]
  );

  // Debounced so typing in the search box does not fire a request per keystroke.
  useEffect(() => {
    const id = setTimeout(load, search ? 300 : 0);
    return () => clearTimeout(id);
  }, [load, search]);

  /** True while the visible rows still belong to a different page. */
  const fetching = loading || loadedPage !== page;

  const setRowStatus = async (
    row: FormSubmission,
    next: FormSubmission["status"]
  ) => {
    try {
      await admin.submissions.setStatus(row.id, next);
      successToast("Status updated");
    } catch {
      errorAlert("Could not update the status", "Please try again.");
      return;
    }
    // Keep the drawer in step if it is showing the row that just changed.
    setOpen((prev) => (prev?.id === row.id ? { ...prev, status: next } : prev));
    await load();
  };

  // Only the first load blanks the card. Paging keeps the table on screen so
  // the page doesn't collapse and jump under the admin on every click.
  if (loading && rows.length === 0) return <p>Loading responses…</p>;

  return (
    <div className="ul-admin-card">
      <div className="ul-admin-header">
        <h1>{title}</h1>
        {rows.length > 0 && (
          <button
            type="button"
            className="ul-btn ul-btn--sm ul-btn--outline"
            onClick={() =>
              downloadAuthedFile(
                `/admin/forms/${formKey}/submissions/export`,
                `${formKey}-responses.csv`
              )
            }
          >
            <i className="bi bi-download" />
            Export CSV
          </button>
        )}
      </div>

      {error && <div className="ul-admin-error">{error}</div>}

      <div className="ul-admin-filters">
        <div className="ul-admin-search">
          <i className="bi bi-search" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or email"
            aria-label="Search responses"
          />
        </div>

        {showStatus && (
          <div className="ul-admin-chips">
            {STATUS_FILTERS.map((f) => (
              <button
                key={f.value}
                type="button"
                className={`ul-chip${status === f.value ? " is-on" : ""}`}
                onClick={() => setStatus(f.value)}
              >
                {f.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {rows.length === 0 ? (
        <div className="ul-admin-empty">
          <div className="icon">
            <i className={`bi ${emptyIcon}`} />
          </div>
          <h3>{search || status ? "Nothing matches that" : emptyTitle}</h3>
          <p>
            {search || status
              ? "Try a different search, or clear the filters."
              : emptyBody}
          </p>
        </div>
      ) : (
        <div className="ul-admin-table-wrapper">
          <table className="ul-admin-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Person</th>
                <th>Event</th>
                <th>Answers</th>
                {showStatus && <th>Status</th>}
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr
                  key={row.id}
                  className="koje-row-clickable"
                  onClick={() => setOpen(row)}
                  tabIndex={0}
                  role="button"
                  aria-label={`Open response from ${row.full_name ?? "this person"}`}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setOpen(row);
                    }
                  }}
                >
                  <td data-label="Date" className="ul-cell-muted">
                    {formatShortDate(row.created_at)}
                  </td>
                  <td
                    data-label="Person"
                    className="ul-cell-tight"
                    title={row.email ?? ""}
                  >
                    {row.full_name ?? "—"}
                    <br />
                    <small>{row.email ?? "No email"}</small>
                  </td>
                  {/* No event means a general response, not a missing one. */}
                  <td
                    data-label="Event"
                    className="ul-cell-tight"
                    title={row.event?.title ?? ""}
                  >
                    {row.event?.title ?? "General"}
                  </td>
                  <td data-label="Answers" className="ul-cell-muted">
                    {row.answers?.length ?? 0} answered
                  </td>
                  {showStatus && (
                    <td data-label="Status">
                      <span className={`ul-status ul-status--${row.status}`}>
                        {row.status}
                      </span>
                    </td>
                  )}
                  <td data-label="" className="text-end">
                    <i
                      className="bi bi-chevron-right koje-row-more"
                      aria-hidden="true"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {open && (
        <SubmissionDetail
          submissionId={open.id}
          showStatus={showStatus}
          onStatusChange={(next) => setRowStatus(open, next)}
          onClose={() => setOpen(null)}
        />
      )}

      <Pager
        page={page}
        lastPage={lastPage}
        total={total}
        label="responses"
        busy={fetching}
        onChange={setPage}
      />
    </div>
  );
}
