"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { events as eventsApi, type EventItem } from "@/utils/api";
import EventCard from "@/components/guest/eventCard";

type Filter = "upcoming" | "past";

export default function EventsListing() {
  /* "Past Events" in the nav links to /events?filter=past, so the tab it asks
     for has to be the one that opens. Only the initial value comes from the
     URL — the tabs below are plain state after that, so clicking one does not
     push a new history entry for every toggle. The page sits behind a Suspense
     boundary because useSearchParams opts this subtree into client rendering. */
  const initial: Filter = useSearchParams().get("filter") === "past" ? "past" : "upcoming";
  const [filter, setFilter] = useState<Filter>(initial);
  const [items, setItems] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    eventsApi
      .list({ upcoming: filter === "upcoming", past: filter === "past" })
      .then((res) => {
        if (!active) return;
        setItems(res.data);
        setError(null);
      })
      .catch(() => {
        if (active) setError("Unable to load events. Please try again later.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [filter]);

  return (
    // Same `ul-events` shell as the homepage section: dark ground, background
    // shape, and decorative vectors. The listing previously sat on plain white,
    // so the two pages showed the same cards in visibly different frames.
    // Bottom padding is trimmed because ul-section-spacing pads both ends,
    // which left up to 120px of empty space between the last card and the footer.
    <section
      className="ul-events ul-events--listing ul-page-dark-end ul-section-spacing"
      style={{ paddingBottom: "clamp(28px, 3vw, 56px)" }}
    >
      <div className="ul-container">
        <div
          className="ul-section-heading text-center justify-content-center wow animate__fadeInUp"
          style={{ marginBottom: 40 }}
        >
          <div>
            <span className="ul-section-sub-title">Creative Commerce Events</span>
            <h2 className="ul-section-title text-white">Our Events</h2>
            <p
              className="ul-section-descr text-white"
              style={{ maxWidth: 640, margin: "0 auto", opacity: 0.85 }}
            >
              From curated pop-up markets to business summits, explore our lineup
              of events designed to empower creative entrepreneurs and connect
              thriving communities.
            </p>
          </div>
        </div>

        {/* tabs */}
        <ul className="nav koje-event-tabs justify-content-center">
          <li className="nav-item">
            <button
              type="button"
              className={`nav-link ${filter === "upcoming" ? "active" : ""}`}
              onClick={() => setFilter("upcoming")}
            >
              Upcoming Events
            </button>
          </li>
          <li className="nav-item">
            <button
              type="button"
              className={`nav-link ${filter === "past" ? "active" : ""}`}
              onClick={() => setFilter("past")}
            >
              Past Events
            </button>
          </li>
        </ul>

        {loading && <p className="text-center text-white">Loading events…</p>}

        {error && (
          <p className="text-center" style={{ color: "var(--ttRed)" }}>
            {error}
          </p>
        )}

        {!loading && !error && items.length === 0 && (
          <p className="text-center text-white">
            No {filter} events to show right now. Check back soon!
          </p>
        )}

        {!loading && !error && items.length > 0 && (
          <div className="ul-events-wrapper">
            <div className="row ul-bs-row row-cols-lg-2 row-cols-1 gy-4 ul-events-grid">
              {items.map((event) => (
                <EventCard key={event.id} event={event} />
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="ul-events-vectors">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/assets/img/events-vector-1.png"
          alt=""
          className="vector-1"
        />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/assets/img/events-vector-2.svg"
          alt=""
          className="vector-2"
        />
      </div>
    </section>
  );
}
