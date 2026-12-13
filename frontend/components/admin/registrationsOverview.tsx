"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { admin, imageUrl, type EventItem } from "@/utils/api";
import { formatShortDate } from "@/utils/format";
import Pager from "./pager";

/**
 * Admin → Registrations: one card per event. Active (not yet ended) events by
 * default, soonest first; switch to see every event. Each card opens that
 * event's registrants — guests, and vendors too for a pop-up market.
 */
export default function RegistrationsOverview() {
  const [scope, setScope] = useState<"active" | "all">("active");
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<EventItem[] | null>(null);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    admin.events
      .list(page, undefined, scope === "active")
      .then((res) => {
        if (!active) return;
        setRows(res.data);
        setLastPage(res.meta.last_page);
        setTotal(res.meta.total);
        setError(null);
      })
      .catch(() => active && setError("Could not load events."));
    return () => {
      active = false;
    };
  }, [page, scope]);

  const switchScope = (next: "active" | "all") => {
    setScope(next);
    setPage(1);
    setRows(null);
  };

  return (
    <div className="ul-admin-card">
      <div className="ul-admin-header">
        <h1>Registrations</h1>
        <Link href="/admin/registrations/all" className="ul-btn ul-btn--sm ul-btn--outline">
          <i className="bi bi-list-ul" /> Everyone, in one list
        </Link>
      </div>

      <div className="koje-seg" role="tablist" aria-label="Which events">
        <button
          type="button"
          role="tab"
          aria-selected={scope === "active"}
          className={scope === "active" ? "is-on" : ""}
          onClick={() => switchScope("active")}
        >
          Active events
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={scope === "all"}
          className={scope === "all" ? "is-on" : ""}
          onClick={() => switchScope("all")}
        >
          All events
        </button>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}
      {!rows && !error && <p>Loading…</p>}
      {rows && rows.length === 0 && (
        <p className="ul-admin-note">
          {scope === "active" ? "No upcoming or ongoing events." : "No events yet."}
        </p>
      )}

      <div className="koje-reg-grid">
        {rows?.map((e) => {
          const popup = e.event_type === "popup";
          const base = `/admin/events/${e.slug}/registrations`;
          return (
            <div className="koje-reg-card" key={e.slug}>
              <Link href={base} className="koje-reg-card-img">
                <img src={imageUrl(e.banner_image)} alt="" />
                {popup && <span className="koje-reg-badge">Pop-up market</span>}
              </Link>
              <div className="koje-reg-card-body">
                <Link href={base} className="koje-reg-card-title">
                  {e.title}
                </Link>
                <span className="koje-reg-card-date">
                  <i className="bi bi-calendar-event" aria-hidden="true" />{" "}
                  {formatShortDate(e.starts_at)}
                  {!e.is_published && " · Draft"}
                </span>

                <div className="koje-reg-counts">
                  <Link href={`${base}?tab=guests`}>
                    <strong>{e.registrations_count ?? 0}</strong>
                    <span>Guests</span>
                  </Link>
                  {popup && (
                    <Link href={`${base}?tab=vendors`}>
                      <strong>{e.popup_vendor_applications_count ?? 0}</strong>
                      <span>Vendors</span>
                    </Link>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {lastPage > 1 && <Pager page={page} lastPage={lastPage} total={total} label="events" onChange={setPage} />}
    </div>
  );
}
