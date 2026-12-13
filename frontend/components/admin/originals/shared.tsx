"use client";

import type { OriginalsBulkStatus, OriginalsOrderStatus } from "@/utils/api";
import styles from "./originalsAdmin.module.css";

/** Bootstrap badge tone per status, so a glance at the list shows where things stand. */
export const ORDER_TONE: Record<OriginalsOrderStatus, string> = {
  received: "primary",
  reviewing: "info",
  awaiting_payment: "warning",
  in_production: "secondary",
  ready: "success",
  completed: "dark",
  cancelled: "danger",
};

export const BULK_TONE: Record<OriginalsBulkStatus, string> = {
  new: "primary",
  contacted: "info",
  quoted: "warning",
  sampling: "secondary",
  in_production: "secondary",
  delivered: "success",
  cancelled: "danger",
};

export const formatDate = (iso: string | null | undefined, withTime = false) => {
  if (!iso) return "—";
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso);
  return d.toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  });
};

export const formatSize = (bytes: number) =>
  bytes > 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;

/** Digits only, with Nigeria's 0 swapped for 234, for wa.me links. */
export const whatsappLink = (phone: string) => {
  let digits = phone.replace(/\D/g, "");
  if (digits.startsWith("0")) digits = `234${digits.slice(1)}`;
  return `https://wa.me/${digits}`;
};

export const CONTACT_BY: Record<string, string> = {
  whatsapp: "WhatsApp",
  call: "Phone call",
  email: "Email",
};

/** Status filter tabs with a count on each. */
export function StatusTabs<S extends string>({
  statuses,
  counts,
  value,
  onChange,
}: {
  statuses: Record<S, string>;
  counts: Partial<Record<S, number>>;
  value: string;
  onChange: (status: string) => void;
}) {
  const total = Object.values<number | undefined>(counts).reduce<number>((s, n) => s + (n ?? 0), 0);
  const entries = Object.entries(statuses) as [S, string][];

  return (
    <div className={styles.tabs} role="tablist">
      <button
        type="button"
        role="tab"
        aria-selected={value === ""}
        className={`${styles.tab} ${value === "" ? styles.tabActive : ""}`}
        onClick={() => onChange("")}
      >
        All <span className={styles.count}>{total}</span>
      </button>
      {entries.map(([key, label]) => (
        <button
          key={key}
          type="button"
          role="tab"
          aria-selected={value === key}
          className={`${styles.tab} ${value === key ? styles.tabActive : ""}`}
          onClick={() => onChange(key)}
        >
          {label} <span className={styles.count}>{counts[key] ?? 0}</span>
        </button>
      ))}
    </div>
  );
}

/** Contact shortcuts: WhatsApp, call, email. */
export function ContactLinks({ phone, email }: { phone: string; email: string }) {
  return (
    <div className={styles.contactLinks}>
      <a className="ul-btn ul-btn--sm" href={whatsappLink(phone)} target="_blank" rel="noopener noreferrer">
        <i className="bi bi-whatsapp" aria-hidden="true" /> WhatsApp
      </a>
      <a className="ul-btn ul-btn--sm ul-btn--outline" href={`tel:${phone.replace(/\s/g, "")}`}>
        <i className="bi bi-telephone" aria-hidden="true" /> Call
      </a>
      <a className="ul-btn ul-btn--sm ul-btn--outline" href={`mailto:${email}`}>
        <i className="bi bi-envelope" aria-hidden="true" /> Email
      </a>
    </div>
  );
}
