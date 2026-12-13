"use client";

import { useEffect, useState } from "react";
import Link from "@/components/layout/siteLink";
import { events as eventsApi, type EventItem } from "@/utils/api";
import EventCard from "@/components/guest/eventCard";

/**
 * Homepage "Upcoming Events" section — pulls the next few published events from
 * the API. Falls back gracefully when the API is unreachable.
 */
export default function HomeEvents() {
  const [items, setItems] = useState<EventItem[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    eventsApi
      .list({ upcoming: true })
      .then((res) => setItems(res.data.slice(0, 4)))
      .catch(() => setItems([]))
      .finally(() => setLoaded(true));
  }, []);

  return (
    <section className="ul-events ul-section-spacing" id="event">
      <div className="ul-container">
        <div className="ul-section-heading align-items-center wow animate__fadeInUp">
          <div className="left">
            <span className="ul-section-sub-title">Upcoming Events</span>
            <h2 className="ul-section-title text-white">Our Event Schedule</h2>
          </div>
          <Link href="/events" className="ul-btn">
            <i className="flaticon-fast-forward-double-right-arrows-symbol" />
            Explore More
          </Link>
        </div>

        {loaded && items.length === 0 ? (
          <p className="text-white">
            No upcoming events right now — check back soon!
          </p>
        ) : (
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
        <img
          src="/assets/img/events-vector-1.png"
          alt="Events decoration"
          className="vector-1"
        />
        <img
          src="/assets/img/events-vector-2.svg"
          alt="Events decoration"
          className="vector-2"
        />
      </div>
    </section>
  );
}
