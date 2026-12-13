"use client";

import Link from "@/components/layout/siteLink";
import { collectionHref } from "@/data/originals";
import S from "./originals.module.css";

/** Loading, error and not-found states, shared by the Originals pages. */
export function OriginalsLoading({ label = "Loading…" }: { label?: string }) {
  return (
    <div className={S.state} role="status">
      <span className={S.spinner} aria-hidden />
      <span>{label}</span>
    </div>
  );
}

export function OriginalsError({ message, retry }: { message: string; retry?: () => void }) {
  return (
    <div className={S.state} role="alert">
      <i className="bi bi-wifi-off" style={{ fontSize: 28, color: "var(--ul-primary)" }} />
      <span>{message}</span>
      {retry && (
        <button type="button" className="ul-btn" onClick={retry}>
          <i className="bi bi-arrow-clockwise" /> Try again
        </button>
      )}
    </div>
  );
}

export function OutfitNotFound() {
  return (
    <div className={S.state}>
      <i className="bi bi-search" style={{ fontSize: 28, color: "var(--ul-primary)" }} />
      <b>We couldn&apos;t find that outfit.</b>
      <span>It may have been renamed or is no longer available.</span>
      <Link href={collectionHref()} className="ul-btn">
        <i className="flaticon-fast-forward-double-right-arrows-symbol" /> Browse the collection
      </Link>
    </div>
  );
}
