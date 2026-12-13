"use client";

import { useEffect, useState } from "react";
import type { OriginalsBulkKind } from "@/utils/api";
import BulkRequestForm from "./bulkRequestForm";
import { BULK_TYPE_EVENT } from "./bulkTiles";
import S from "./originals.module.css";

/** The hash that opens the request modal, e.g. a link to `.../bulk-production?outfit=x#request`. */
const HASH = "#request";

/**
 * The quote request form in a pop-up instead of a page section.
 *
 * It opens on:
 * - any link on the page whose href ends in `#request` ("Request A Quote"),
 * - a tile or type button (they fire BULK_TYPE_EVENT with the type to pick),
 * - arriving with `#request` in the address (e.g. "Ordering for a group?" on an outfit).
 *
 * The form stays mounted while the modal is closed, so closing it by accident
 * does not lose what the visitor has typed.
 */
export default function BulkRequestModal({
  kind,
  initialType,
  outfitSlug,
}: {
  kind: OriginalsBulkKind;
  initialType?: string;
  outfitSlug?: string;
}) {
  const [open, setOpen] = useState(false);
  // The latest type picked, so a tile clicked before the form has loaded still counts.
  const [type, setType] = useState(initialType);

  useEffect(() => {
    const openNow = () => setOpen(true);

    // Arrived with #request in the address.
    if (window.location.hash === HASH) setTimeout(openNow, 0);

    const onType = (e: Event) => {
      const t = (e as CustomEvent<string>).detail;
      if (t) setType(t);
      openNow();
    };

    // Any "#request" link on the page opens the modal instead of jumping.
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement | null)?.closest?.("a[href]");
      if (!a || !(a.getAttribute("href") ?? "").endsWith(HASH)) return;
      e.preventDefault();
      openNow();
    };

    window.addEventListener(BULK_TYPE_EVENT, onType);
    document.addEventListener("click", onClick);
    return () => {
      window.removeEventListener(BULK_TYPE_EVENT, onType);
      document.removeEventListener("click", onClick);
    };
  }, []);

  // Lock the page behind, close on Escape, and drop #request from the address on close.
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
      if (window.location.hash === HASH) {
        window.history.replaceState(null, "", window.location.pathname + window.location.search);
      }
    };
  }, [open]);

  return (
    <div
      className={S.reqModal}
      hidden={!open}
      role="dialog"
      aria-modal="true"
      aria-label="Request a quote"
      onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}
    >
      <div className={S.reqModalInner}>
        <button type="button" className={S.reqModalClose} onClick={() => setOpen(false)} aria-label="Close">
          <i className="bi bi-x-lg" />
        </button>
        <BulkRequestForm kind={kind} initialType={type} outfitSlug={outfitSlug} />
      </div>
    </div>
  );
}

