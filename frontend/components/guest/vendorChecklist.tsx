"use client";

import Link from "next/link";
import type { VendorChecklistItem } from "@/utils/api";

/**
 * The vendor's preparation checklist.
 *
 * Renders only — every item is DERIVED on the backend by VendorChecklistBuilder
 * and arrives ready. Nothing here is tickable by hand.
 *
 * The logic lives server-side rather than being duplicated in TypeScript because
 * two copies of "is this vendor paid up" drift, and the one that is wrong is
 * always the one the vendor is looking at. It also means one stored fact — the
 * marketing-kit download — is checked in the same place as the derived ones.
 *
 * Items the vendor cannot act on say who is holding them. Six unticked boxes
 * with no explanation reads as neglected homework rather than as waiting on
 * someone else.
 */
export default function VendorChecklist({
  items,
}: {
  items: VendorChecklistItem[];
}) {
  if (items.length === 0) {
    return (
      <p className="ul-vendor-due">
        Your checklist appears once you have applied to an edition.
      </p>
    );
  }

  return (
    <ul className="ul-vendor-checklist">
      {items.map((item) => (
        <li key={item.key}>
          <span
            className={"tick" + (item.complete ? " tick--done" : "")}
            aria-hidden="true"
          >
            <i className="bi bi-check-lg" />
          </span>

          <span>
            <span className={item.complete ? "" : "opacity-75"}>
              {item.label}
            </span>

            {!item.complete && item.waiting && (
              <span className="waiting">{item.waiting}</span>
            )}

            {/* Only linked when the vendor can actually do something about it. */}
            {!item.complete && item.actionable && item.href && (
              <Link href={item.href} className="waiting text-decoration-underline">
                Go to it
              </Link>
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}
