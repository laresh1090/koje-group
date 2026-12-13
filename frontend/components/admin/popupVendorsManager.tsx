"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  admin,
  ApiError,
  type EventItem,
  type FormAnswer,
  type PopupVendor,
  type PopupVendorApplication,
} from "@/utils/api";
import { successToast } from "@/utils/alert";
import { formatShortDate } from "@/utils/format";
import AnswerValue from "@/components/admin/answerValue";
import Modal from "./modal";

const naira = (amount: number) =>
  new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 0,
  }).format(amount);

/** Blank input means "no fee"; anything else is naira. */
const toFee = (raw: string): number | null =>
  raw.trim() === "" ? null : Number(raw);

type Status = "new" | "selected" | "paid";

/** One vendor on screen: a registration, someone added by hand, or both. */
type Row = {
  key: string;
  brand: string;
  contact: string | null;
  email: string | null;
  phone: string | null;
  registeredAt: string | null;
  answers: FormAnswer[];
  application: PopupVendorApplication | null;
  vendor: PopupVendor | null;
  status: Status;
};

const answer = (answers: FormAnswer[], ...slugs: string[]) =>
  answers.find((a) => slugs.includes(a.field_slug))?.display || null;

/**
 * Choosing the vendors for one pop-up market.
 *
 * Every vendor who registered (or was added by hand) is one card. Selecting a
 * vendor asks what they will pay; selected vendors then pay through the
 * event's payment link with the brand name and email shown here.
 */
export default function PopupVendorsManager({ slug }: { slug: string }) {
  const [event, setEvent] = useState<EventItem | null>(null);
  const [applications, setApplications] = useState<PopupVendorApplication[]>([]);
  const [vendors, setVendors] = useState<PopupVendor[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | Status>("all");
  const [viewing, setViewing] = useState<Row | null>(null);
  /** The event's vendor fee while it is being edited; null when not editing. */
  const [feeDraft, setFeeDraft] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [manual, setManual] = useState({
    brand_name: "",
    email: "",
    contact_name: "",
    phone: "",
  });
  const [copied, setCopied] = useState(false);
  // Bumped after every change, which re-runs the fetch below.
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let active = true;
    Promise.all([admin.events.show(slug), admin.popupVendors.list(slug)])
      .then(([ev, list]) => {
        if (!active) return;
        setEvent(ev.data);
        setApplications(list.data.applications);
        setVendors(list.data.vendors);
        setError(null);
      })
      .catch(() => active && setError("Could not load the vendors for this event."))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [slug, version]);

  const rows: Row[] = useMemo(() => {
    const statusOf = (v: PopupVendor | null): Status =>
      v?.paid_at ? "paid" : v?.is_selected ? "selected" : "new";

    const fromApplications = applications.map((app) => {
      const answers = app.answers ?? [];
      return {
        key: `app-${app.id}`,
        brand: app.brand_name || "Unnamed brand",
        contact: app.full_name ?? answer(answers, "name", "contact_name"),
        email: app.email,
        phone: answer(answers, "phone"),
        registeredAt: app.created_at,
        answers,
        application: app,
        vendor: app.vendor ?? null,
        status: statusOf(app.vendor ?? null),
      };
    });

    const byHand = vendors
      .filter((v) => !v.form_submission_id)
      .map((v) => ({
        key: `v-${v.id}`,
        brand: v.brand_name,
        contact: v.contact_name,
        email: v.email,
        phone: v.phone,
        registeredAt: null,
        answers: [],
        application: null,
        vendor: v,
        status: statusOf(v),
      }));

    return [...fromApplications, ...byHand];
  }, [applications, vendors]);

  const counts = {
    all: rows.length,
    new: rows.filter((r) => r.status === "new").length,
    selected: rows.filter((r) => r.status === "selected").length,
    paid: rows.filter((r) => r.status === "paid").length,
  };
  const shown = filter === "all" ? rows : rows.filter((r) => r.status === filter);

  const run = async (key: string, action: () => Promise<unknown>, done: string) => {
    setBusy(key);
    setError(null);
    try {
      await action();
      setVersion((v) => v + 1);
      successToast(done);
      return true;
    } catch (err) {
      setError(
        err instanceof ApiError ? err.firstError() ?? err.message : "That change could not be saved."
      );
      return false;
    } finally {
      setBusy(null);
    }
  };

  /** Select a vendor. They pay the event's vendor fee — nothing to ask. */
  const select = (row: Row) =>
    run(
      row.key,
      () =>
        row.vendor
          ? admin.popupVendors.update(row.vendor.id, { is_selected: true })
          : admin.popupVendors.select(slug, { form_submission_id: row.application!.id }),
      `${row.brand} selected`
    );

  /** One fee for every vendor at this event. */
  const saveEventFee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (feeDraft === null) return;
    const ok = await run(
      "fee",
      () => admin.events.update(slug, { vendor_fee: toFee(feeDraft) }),
      "Vendor fee saved"
    );
    if (ok) setFeeDraft(null);
  };

  const unselect = (row: Row) =>
    row.vendor &&
    run(row.key, () => admin.popupVendors.update(row.vendor!.id, { is_selected: false }), `${row.brand} unselected`);

  const remove = (row: Row) => {
    if (!row.vendor || !window.confirm(`Remove ${row.brand}?`)) return;
    run(row.key, () => admin.popupVendors.remove(row.vendor!.id), `${row.brand} removed`);
  };

  const addManual = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await run(
      "manual",
      () =>
        admin.popupVendors.select(slug, {
          brand_name: manual.brand_name,
          email: manual.email,
          contact_name: manual.contact_name || undefined,
          phone: manual.phone || undefined,
        }),
      `${manual.brand_name} added and selected`
    );
    if (ok) {
      setManual({ brand_name: "", email: "", contact_name: "", phone: "" });
      setAdding(false);
    }
  };

  /**
   * The vendors in the current filter as a CSV: contact details, status, fee
   * and payment, then one column per vendor-form question. Uploaded files
   * appear by name.
   */
  const exportCsv = () => {
    const fixed = new Set(["brand_name", "name", "contact_name", "email", "phone"]);
    const extra: { slug: string; label: string }[] = [];
    for (const r of shown) {
      for (const a of r.answers) {
        if (!fixed.has(a.field_slug) && !extra.some((x) => x.slug === a.field_slug)) {
          extra.push({ slug: a.field_slug, label: a.field_label });
        }
      }
    }

    const status = (r: Row) =>
      r.status === "paid" ? "Paid" : r.status === "selected" ? "Selected" : "New";

    const header = [
      "Brand",
      "Contact person",
      "Email",
      "Phone",
      "Status",
      "Fee (NGN)",
      "Amount paid (NGN)",
      "Paid on",
      "Applied on",
      "Source",
      ...extra.map((x) => x.label),
    ];
    const lines = shown.map((r) =>
      [
        r.brand,
        r.contact ?? "",
        r.email ?? "",
        r.phone ?? "",
        status(r),
        r.vendor?.is_selected || r.vendor?.paid_at ? r.vendor?.amount_due ?? 0 : "",
        r.vendor?.amount_paid ?? "",
        r.vendor?.paid_at ? formatShortDate(r.vendor.paid_at) : "",
        r.registeredAt ? formatShortDate(r.registeredAt) : "",
        r.application ? "Registration form" : "Added by hand",
        ...extra.map((x) => r.answers.find((a) => a.field_slug === x.slug)?.display ?? ""),
      ]
        .map((v) => `"${String(v).replace(/[\r\n]+/g, " ").replace(/"/g, '""')}"`)
        .join(",")
    );

    // The BOM makes Excel read the file as UTF-8 (names with accents, ₦).
    const csv = "\uFEFF" + [header.join(","), ...lines].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `vendors-${slug}${filter === "all" ? "" : `-${filter}`}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    successToast(`Downloaded ${shown.length} vendor${shown.length === 1 ? "" : "s"}`);
  };

  const paymentUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/events/${slug}/vendor-payment`
      : `/events/${slug}/vendor-payment`;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(paymentUrl);
      setCopied(true);
      successToast("Payment link copied");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked — the link is on screen to copy by hand.
    }
  };

  if (loading) return <p>Loading vendors…</p>;

  if (event && event.event_type !== "popup") {
    return (
      <div className="ul-admin-card">
        <p>
          {event.title} is a normal event, so it has no vendors. Change its type
          to &ldquo;Pop-up market&rdquo; in{" "}
          <Link href={`/admin/events/${slug}/edit`}>the event editor</Link> to
          take vendor registrations.
        </p>
      </div>
    );
  }

  const statusPill = (row: Row) =>
    row.status === "paid" ? (
      <span className="koje-pill koje-pill--paid">
        <i className="bi bi-check-circle-fill" /> Paid
        {row.vendor?.amount_paid ? ` ${naira(row.vendor.amount_paid)}` : ""}
      </span>
    ) : row.status === "selected" ? (
      <span className="koje-pill koje-pill--selected">
        <i className="bi bi-star-fill" /> Selected ·{" "}
        {row.vendor?.amount_due ? `${naira(row.vendor.amount_due)} to pay` : "Free"}
      </span>
    ) : (
      <span className="koje-pill koje-pill--new">New</span>
    );

  return (
    <div className="ul-admin-card koje-vm">
      {/* ---- summary ---- */}
      <div className="koje-vm-top">
        <div className="koje-vm-stats">
          <div>
            <strong>{counts.all}</strong>
            <span>Applied</span>
          </div>
          <div>
            <strong>{counts.selected + counts.paid}</strong>
            <span>Selected</span>
          </div>
          <div>
            <strong>{counts.paid}</strong>
            <span>Paid</span>
          </div>
        </div>
        <div className="koje-vm-actions">
          <button type="button" className="ul-btn ul-btn--sm" onClick={() => setAdding(true)}>
            <i className="bi bi-plus-lg" /> Add vendor
          </button>
          <Link href={`/admin/events/${slug}/forms`} className="ul-btn ul-btn--sm ul-btn--outline">
            <i className="bi bi-ui-checks" /> Vendor questions
          </Link>
        </div>
      </div>

      <div className="koje-vm-fee">
        <i className="bi bi-cash-coin" aria-hidden="true" />
        {feeDraft === null ? (
          <>
            <div className="koje-vm-fee-text">
              <span>Vendor fee for this event — every selected vendor pays this</span>
              <strong>{event?.vendor_fee ? naira(event.vendor_fee) : "Free"}</strong>
            </div>
            <button
              type="button"
              className="ul-btn ul-btn--sm ul-btn--outline"
              onClick={() => setFeeDraft(event?.vendor_fee != null ? String(event.vendor_fee) : "")}
            >
              <i className="bi bi-pencil" /> {event?.vendor_fee ? "Edit fee" : "Set fee"}
            </button>
          </>
        ) : (
          <form onSubmit={saveEventFee}>
            <label htmlFor="vm-event-fee" className="koje-vm-fee-text">
              <span>Vendor fee (₦) — leave blank if free</span>
            </label>
            <input
              id="vm-event-fee"
              type="number"
              min={0}
              step="0.01"
              autoFocus
              placeholder="e.g. 20000"
              value={feeDraft}
              onChange={(e) => setFeeDraft(e.target.value)}
            />
            <button type="submit" className="ul-btn ul-btn--sm" disabled={busy === "fee"}>
              {busy === "fee" ? "Saving…" : "Save"}
            </button>
            <button type="button" className="ul-btn ul-btn--sm ul-btn--outline" onClick={() => setFeeDraft(null)}>
              Cancel
            </button>
          </form>
        )}
      </div>

      <div className="koje-vm-pay">
        <i className="bi bi-credit-card" aria-hidden="true" />
        <div>
          <strong>Payment link for selected vendors</strong>
          <span>
            Send this to the vendors you select. They pay the fee you set, using
            the brand name and email shown on their card.
          </span>
        </div>
        <button type="button" className="ul-btn ul-btn--sm ul-btn--outline" onClick={copyLink}>
          <i className="bi bi-clipboard" /> {copied ? "Copied" : "Copy link"}
        </button>
      </div>

      {error && <div className="ul-admin-error">{error}</div>}

      {/* ---- filter ---- */}
      <div className="koje-seg" role="tablist" aria-label="Filter vendors">
        {(
          [
            ["all", "All"],
            ["new", "New"],
            ["selected", "Selected"],
            ["paid", "Paid"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={filter === key}
            className={filter === key ? "is-on" : ""}
            onClick={() => setFilter(key)}
          >
            {label} ({counts[key]})
          </button>
        ))}
      </div>

      <div className="koje-vm-export">
        <button
          type="button"
          className="ul-btn ul-btn--sm ul-btn--outline"
          onClick={exportCsv}
          disabled={shown.length === 0}
        >
          <i className="bi bi-download" />{" "}
          {filter === "all"
            ? "Download CSV"
            : `Download ${filter === "new" ? "new" : filter} vendors (CSV)`}
        </button>
      </div>

      {/* ---- vendors ---- */}
      {shown.length === 0 ? (
        <div className="ul-admin-empty">
          <div className="icon">
            <i className="bi bi-shop" aria-hidden="true" />
          </div>
          <h3>{rows.length === 0 ? "No vendors yet" : "Nobody here"}</h3>
          <p>
            {rows.length === 0
              ? "Vendors who apply with “Register as Vendor” on the event page appear here."
              : "No vendors match this filter."}
          </p>
        </div>
      ) : (
        <div className="koje-vm-list">
          {shown.map((row) => (
            <div className={`koje-vm-card is-${row.status}`} key={row.key}>
              <div className="koje-vm-main">
                <div className="koje-vm-avatar" aria-hidden="true">
                  {row.brand.charAt(0).toUpperCase()}
                </div>
                <div className="koje-vm-info">
                  <h3>{row.brand}</h3>
                  <p>
                    {[row.contact, row.email, row.phone].filter(Boolean).join(" · ")}
                  </p>
                  <small>
                    {row.registeredAt
                      ? `Applied ${formatShortDate(row.registeredAt)}`
                      : "Added by hand"}
                  </small>
                </div>
                <div className="koje-vm-status">{statusPill(row)}</div>
              </div>

              <div className="koje-vm-buttons">
                {row.application && (
                  <button
                    type="button"
                    className="ul-btn ul-btn--sm ul-btn--outline"
                    onClick={() => setViewing(row)}
                  >
                    <i className="bi bi-eye" /> View details
                  </button>
                )}
                {row.status === "new" && (
                  <button
                    type="button"
                    className="ul-btn ul-btn--sm"
                    disabled={busy === row.key}
                    onClick={() => select(row)}
                  >
                    <i className="bi bi-check-lg" /> {busy === row.key ? "Selecting…" : "Select"}
                  </button>
                )}
                {row.status === "selected" && (
                  <>
                    <button
                      type="button"
                      className="ul-btn ul-btn--sm ul-btn--outline"
                      disabled={busy === row.key}
                      onClick={() => unselect(row)}
                    >
                      Unselect
                    </button>
                  </>
                )}
                {!row.application && row.vendor && !row.vendor.paid_at && (
                  <button
                    type="button"
                    className="ul-btn ul-btn--sm ul-btn--danger"
                    disabled={busy === row.key}
                    onClick={() => remove(row)}
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ---- details ---- */}
      {viewing && (
        <Modal
          open
          onClose={() => setViewing(null)}
          eyebrow="Vendor application"
          title={viewing.brand}
          size="lg"
          footer={
            viewing.status === "new" ? (
              <button
                type="button"
                className="ul-btn"
                onClick={() => {
                  select(viewing);
                  setViewing(null);
                }}
              >
                <i className="bi bi-check-lg" /> Select this vendor
              </button>
            ) : undefined
          }
        >
          <div className="koje-vm-detail-status">{statusPill(viewing)}</div>
          <dl className="koje-vm-answers">
            {viewing.answers.map((a) => (
              <div key={a.field_slug}>
                <dt>{a.field_label}</dt>
                <dd>
                  <AnswerValue answer={a} />
                </dd>
              </div>
            ))}
          </dl>
        </Modal>
      )}

      {/* ---- add by hand ---- */}
      {adding && (
        <Modal open onClose={() => setAdding(false)} eyebrow="Add vendor" title="Add a vendor by hand" size="md">
          <form onSubmit={addManual} className="ul-sform">
            <p className="ul-admin-note">
              For a brand that didn&rsquo;t apply through the form. They&rsquo;re
              selected straight away and pay the event&rsquo;s vendor fee with this brand name and email.
            </p>
            <div className="row ul-bs-row">
              <div className="col-md-6 form-group">
                <label htmlFor="pv-brand">Brand name *</label>
                <input
                  id="pv-brand"
                  required
                  value={manual.brand_name}
                  onChange={(e) => setManual({ ...manual, brand_name: e.target.value })}
                />
              </div>
              <div className="col-md-6 form-group">
                <label htmlFor="pv-email">Email *</label>
                <input
                  id="pv-email"
                  type="email"
                  required
                  value={manual.email}
                  onChange={(e) => setManual({ ...manual, email: e.target.value })}
                />
              </div>
              <div className="col-md-6 form-group">
                <label htmlFor="pv-contact">Contact person</label>
                <input
                  id="pv-contact"
                  value={manual.contact_name}
                  onChange={(e) => setManual({ ...manual, contact_name: e.target.value })}
                />
              </div>
              <div className="col-md-6 form-group">
                <label htmlFor="pv-phone">Phone</label>
                <input
                  id="pv-phone"
                  value={manual.phone}
                  onChange={(e) => setManual({ ...manual, phone: e.target.value })}
                />
              </div>
            </div>
            <div className="koje-composer-foot">
              <button type="button" className="ul-btn ul-btn--outline" onClick={() => setAdding(false)}>
                Cancel
              </button>
              <button type="submit" className="ul-btn" disabled={busy === "manual"}>
                <i className="bi bi-plus-lg" /> {busy === "manual" ? "Adding…" : "Add vendor"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
