"use client";

/**
 * Page controls for the admin tables.
 *
 * One component so every list paginates identically — the alternative was each
 * table growing its own Prev/Next pair with slightly different wording.
 *
 * Renders nothing for a single page: controls that can never do anything are
 * just noise above the fold.
 */
export default function Pager({
  page,
  lastPage,
  total,
  label = "results",
  busy = false,
  onChange,
}: {
  page: number;
  lastPage: number;
  /** Row count across every page, for the "N of M" summary. */
  total: number;
  /** Plural noun for the summary line, e.g. "registrations". */
  label?: string;
  /** Disables the controls while a page is in flight. */
  busy?: boolean;
  onChange: (page: number) => void;
}) {
  if (lastPage <= 1) return null;

  return (
    <div className="ul-admin-pager">
      <span className="ul-admin-pager__status">
        Page <strong>{page}</strong> of <strong>{lastPage}</strong> ·{" "}
        <strong>{total}</strong> {label}
      </span>

      <div className="ul-admin-pager__pages">
        <button
          type="button"
          className="ul-page-btn"
          onClick={() => onChange(page - 1)}
          disabled={page <= 1 || busy}
          aria-label="Previous page"
        >
          <i className="bi bi-chevron-left" />
        </button>

        {pageItems(page, lastPage).map((item, i) =>
          item === "gap" ? (
            // Keyed by position: the gaps carry no identity of their own.
            <span key={`gap-${i}`} className="ul-page-gap">
              …
            </span>
          ) : (
            <button
              key={item}
              type="button"
              className={`ul-page-btn${item === page ? " is-active" : ""}`}
              onClick={() => onChange(item)}
              disabled={busy}
              aria-label={`Page ${item}`}
              aria-current={item === page ? "page" : undefined}
            >
              {item}
            </button>
          )
        )}

        <button
          type="button"
          className="ul-page-btn"
          onClick={() => onChange(page + 1)}
          disabled={page >= lastPage || busy}
          aria-label="Next page"
        >
          <i className="bi bi-chevron-right" />
        </button>
      </div>
    </div>
  );
}

/**
 * The page numbers to show: always the first and last, plus a window around the
 * current page, with gaps standing in for the rest.
 *
 * Keeping first and last present means you can always jump to either end in one
 * click, however many pages there are.
 */
function pageItems(page: number, lastPage: number): (number | "gap")[] {
  // Up to 7 pages fit without collapsing, so show them all.
  if (lastPage <= 7) {
    return Array.from({ length: lastPage }, (_, i) => i + 1);
  }

  const items: (number | "gap")[] = [1];

  // Shift the window at the ends so it stays the same width throughout, rather
  // than shrinking as it runs into page 1 or the last page.
  let start = Math.max(2, page - 1);
  let end = Math.min(lastPage - 1, page + 1);
  if (page <= 3) end = 4;
  if (page >= lastPage - 2) start = lastPage - 3;

  if (start > 2) items.push("gap");
  for (let p = start; p <= end; p++) items.push(p);
  if (end < lastPage - 1) items.push("gap");

  items.push(lastPage);
  return items;
}
