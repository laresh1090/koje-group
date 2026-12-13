"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "@/components/layout/siteLink";
import MomentsModal, { type MomentPhoto } from "@/components/guest/momentsModal";

/* What width the card image actually occupies, so the optimizer ships a file
   sized for the slot rather than for the viewport: three across on desktop,
   two on tablet, one on a phone. Without this every card would download a
   full-width image. */
const CARD_SIZES = "(min-width: 992px) 33vw, (min-width: 768px) 50vw, 100vw";

export type TimelineEvent = {
  title: string;
  /** Badge over the card image, e.g. "3rd edition". Falls back to `date`. */
  edition?: string;
  /** Display date, e.g. "December 2025". Pre-formatted by the caller. */
  date: string;
  year: string;
  venue: string;
  summary: string;
  image: string;
  /** Key matching `MomentPhoto.category` — which photos this event owns. */
  photoKey?: string;
  /** Slug of the published event page, when one exists. */
  slug?: string;
  /** Press coverage of this edition, shown as a small link on the card. */
  press?: { outlet: string; href: string };
};

type Props = {
  events: TimelineEvent[];
  /** All event photos; each card shows the ones matching its `photoKey`. */
  photos?: MomentPhoto[];
};

/**
 * Past events as year tabs rather than one long stack.
 *
 * Stacking every year vertically made the page enormous; picking a year keeps
 * the archive to a single screen of cards no matter how many editions we add.
 */
export default function ImpactTimeline({ events, photos = [] }: Props) {
  const years = useMemo(() => {
    const seen: string[] = [];
    for (const event of events) if (!seen.includes(event.year)) seen.push(event.year);
    return seen;
  }, [events]);

  const [active, setActive] = useState(years[0] ?? "");
  /** Title of the event whose photos are open, or null when closed. */
  const [openEvent, setOpenEvent] = useState<TimelineEvent | null>(null);
  /** Whether the open dialog is showing this event's videos or its photos. */
  const [openMode, setOpenMode] = useState<"photos" | "videos">("photos");

  const visible = events.filter((event) => event.year === active);

  const forEvent = (event: TimelineEvent) =>
    event.photoKey ? photos.filter((p) => p.category === event.photoKey) : [];

  /* The two buttons open separate sets rather than one mixed reel: "View
     Featured Moments" shows only stills, "Watch Video" only footage. Mixing
     them meant paging through photos to reach a video, and stumbling into a
     video while looking at photos. */
  const photosFor = (event: TimelineEvent) => forEvent(event).filter((p) => !p.video);
  const videosFor = (event: TimelineEvent) => forEvent(event).filter((p) => p.video);

  /** How many tiles it takes to complete the last 3-up desktop row. */
  const gap = visible.length % 3;
  const fillers = gap === 0 ? [] : Array.from({ length: 3 - gap }, (_, i) => i);

  return (
    <section className="ul-blogs-2 ul-section-spacing koje-timeline-section koje-band-tint">
      <div className="ul-container">
        <div className="ul-section-heading align-items-center wow animate__fadeInUp">
          <div className="left">
            <span className="ul-section-sub-title">The Record</span>
            <h2 className="ul-section-title">Every Event We Have Hosted</h2>
          </div>
          {/* Desktop position: opposite the title. The mobile copy below the
              cards replaces it — see `.koje-timeline-cta`. */}
          <Link href="/events" className="ul-btn koje-timeline-head-btn">
            <i className="flaticon-fast-forward-double-right-arrows-symbol"></i> Upcoming Events
          </Link>
        </div>

        {/* Year picker, laid out along one line. */}
        <div className="koje-year-tabs wow animate__fadeInUp" role="tablist">
          {years.map((year) => (
            <button
              key={year}
              type="button"
              role="tab"
              aria-selected={active === year}
              className={`koje-year-tab${active === year ? " is-active" : ""}`}
              onClick={() => setActive(year)}
            >
              <span className="koje-year-tab-num">{year}</span>
              <span className="koje-year-tab-count">
                {events.filter((e) => e.year === year).length} events
              </span>
            </button>
          ))}
        </div>

        {/* Cards for the selected year, side by side. */}
        <div className="row row-cols-lg-3 row-cols-md-2 row-cols-1 gy-4 wow animate__fadeInUp">
          {visible.map((event) => {
            const count = photosFor(event).length;
            const videoCount = videosFor(event).length;

            return (
              <div className="col" key={`${event.year}-${event.title}`}>
                <div className="koje-timeline-item">
                  <div className="koje-timeline-img">
                    {event.slug ? (
                      <Link href={`/events/${event.slug}`}>
                        <Image
                          src={event.image}
                          alt={event.title}
                          fill
                          sizes={CARD_SIZES}
                        />
                      </Link>
                    ) : (
                      <Image
                        src={event.image}
                        alt={event.title}
                        fill
                        sizes={CARD_SIZES}
                      />
                    )}
                    <span className="koje-timeline-date">{event.edition ?? event.date}</span>
                  </div>

                  <div className="koje-timeline-txt">
                    {/* The badge now carries the edition, so the date lives
                        here instead — the dot separator is decorative, hence
                        aria-hidden. */}
                    <span className="koje-timeline-venue">
                      <i className="flaticon-pin"></i> {event.venue}
                      <span aria-hidden="true"> · </span>
                      <span className="koje-timeline-when">{event.date}</span>
                    </span>

                    <h3 className="koje-timeline-title koje-fit-one-line">
                      {event.slug ? (
                        <Link href={`/events/${event.slug}`}>{event.title}</Link>
                      ) : (
                        event.title
                      )}
                    </h3>
                    <p className="koje-timeline-descr">{event.summary}</p>

                    {/* Sits with the edition it covers rather than in a press
                        section of its own. Opens the outlet's own article. */}
                    {event.press && (
                      <a
                        href={event.press.href}
                        target="_blank"
                        rel="noopener"
                        className="koje-timeline-press"
                      >
                        <i className="bi bi-newspaper" aria-hidden="true"></i>
                        <span>
                          Covered by {event.press.outlet}
                          <span className="visually-hidden"> (opens in a new tab)</span>
                        </span>
                        <i className="bi bi-box-arrow-up-right" aria-hidden="true"></i>
                      </a>
                    )}

                    {/* Every card carries the gallery button so the row reads
                        evenly. With no photos catalogued yet it is disabled
                        rather than missing — the modal would otherwise open on
                        an empty stage, which reads as a broken button.

                        "Watch Video" only appears where an edition actually has
                        one, and opens the same gallery parked on that slide. */}
                    <div className="koje-timeline-actions">
                      {videoCount > 0 && (
                        <button
                          type="button"
                          className="ul-btn koje-timeline-btn koje-timeline-btn-video"
                          onClick={() => {
                            setOpenMode("videos");
                            setOpenEvent(event);
                          }}
                        >
                          <i className="bi bi-play-circle-fill"></i>
                          {videoCount > 1 ? "Watch Videos" : "Watch Video"}
                        </button>
                      )}

                      <button
                        type="button"
                        className="ul-btn koje-timeline-btn"
                        onClick={() => {
                          setOpenMode("photos");
                          setOpenEvent(event);
                        }}
                        disabled={count === 0}
                        title={count === 0 ? "Photos from this event are coming soon" : undefined}
                      >
                        <i className="flaticon-fast-forward-double-right-arrows-symbol"></i>
                        View Featured Moments
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}

          {/* A year with 1 or 2 events leaves a hole at the end of the 3-up
              desktop row. Pad it with a muted tile so the row reads as
              deliberate. Hidden below lg, where the grid reflows anyway. */}
          {fillers.map((n) => (
            <div className="col koje-timeline-filler-col" key={`filler-${n}`} aria-hidden="true">
              <div className="koje-timeline-filler">
                <i className="flaticon-calendar"></i>
                <p>More editions coming this year.</p>
              </div>
            </div>
          ))}
        </div>

        {/* Mobile position for the same link: centred under the cards, where
            it does not crowd the title. Only one of the two is ever visible,
            so a screen reader never hears it twice. */}
        <div className="koje-timeline-cta">
          <Link href="/events" className="ul-btn">
            <i className="flaticon-fast-forward-double-right-arrows-symbol"></i> Upcoming Events
          </Link>
        </div>
      </div>

      <MomentsModal
        show={openEvent !== null}
        onHide={() => setOpenEvent(null)}
        title={openEvent?.title ?? ""}
        photos={
          openEvent
            ? openMode === "videos"
              ? videosFor(openEvent)
              : photosFor(openEvent)
            : []
        }
        mode={openMode}
      />
    </section>
  );
}
