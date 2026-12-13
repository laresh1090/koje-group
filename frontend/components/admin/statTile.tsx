"use client";

import Link from "next/link";

/**
 * One number, everywhere in the admin.
 *
 * These were raw Bootstrap `border rounded p-3` divs in four different files,
 * which is why they looked transparent and why their heights disagreed — a
 * card with a sub-line grew, the ones beside it did not.
 *
 * Anatomy follows the reference: a 36px tinted icon tile beside the number,
 * the number heavy and tight, the label a 9px tracked uppercase micro-label.
 * Equal heights come from the grid, not from guessing padding.
 *
 * `tone` is MEANING, not decoration — green is money in or work finished,
 * amber is a queue waiting on somebody. A tile that is amber for looks teaches
 * people to ignore amber.
 */

export type StatTone = "brand" | "good" | "warn" | "info" | "neutral";

export default function StatTile({
  label,
  value,
  note,
  icon,
  tone = "neutral",
  href,
  onClick,
}: {
  label: string;
  value: string | number;
  /** Small line under the number — the denominator, the currency, the caveat. */
  note?: string;
  icon?: string;
  tone?: StatTone;
  href?: string;
  onClick?: () => void;
}) {
  const inner = (
    <>
      {icon && (
        <span className={`koje-tile-icon is-${tone}`} aria-hidden="true">
          <i className={`bi ${icon}`} />
        </span>
      )}

      <span className="koje-tile-body">
        <span className={`koje-tile-value is-${tone}`}>{value}</span>
        <span className="koje-tile-label">{label}</span>
        {/* Reserved even when empty, so a tile with a sub-line does not stand
            taller than the ones beside it. */}
        <span className="koje-tile-note">{note ?? " "}</span>
      </span>
    </>
  );

  if (href) {
    return (
      <Link href={href} className="koje-tile">
        {inner}
      </Link>
    );
  }

  if (onClick) {
    return (
      <button type="button" className="koje-tile" onClick={onClick}>
        {inner}
      </button>
    );
  }

  return <div className="koje-tile">{inner}</div>;
}

/** The grid these sit in. Equal heights, wraps sensibly, no Bootstrap columns. */
export function StatGrid({ children }: { children: React.ReactNode }) {
  return <div className="koje-tiles">{children}</div>;
}
