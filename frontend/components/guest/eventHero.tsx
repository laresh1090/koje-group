import { imageUrl, type EventItem } from "@/utils/api";
import { formatEventDate, formatEventTime } from "@/utils/format";
import EventCountdown from "./eventCountdown";
import EventActionButtons from "./eventActionButtons";

/**
 * Fallback backdrop for an event with no uploaded banner. Events that have one
 * use it — the frame's height is fixed by the copy and CSS, never by the
 * image, so any upload (tall, wide or huge) is cropped to fit rather than
 * stretching the page.
 */
const HERO_BACKDROP = "/images/two.jpg";

/**
 * Full-bleed event hero, modelled on the Creative Business Webinar page in the
 * legacy Laravel app: banner photo, dark gradient wash, eyebrow pill, big
 * Quicksand title, a meta pill row, a countdown, then the CTA row.
 *
 * The banner is a background layer, not a sized <img> in the flow — that is
 * what stops a tall portrait upload from blowing the hero out of proportion.
 * The in-flow copy sets the height; the photo only fills whatever that is.
 */
export default function EventHero({
  event,
  past,
}: {
  event: EventItem;
  past: boolean;
}) {
  const time = event.starts_at
    ? `${formatEventTime(event.starts_at)}${
        event.ends_at ? ` – ${formatEventTime(event.ends_at)}` : ""
      }`
    : null;

  const meta = [
    formatEventDate(event.starts_at) || null,
    time,
    event.venue || null,
  ].filter(Boolean) as string[];

  return (
    <section className="ul-ehero">
      <div className="ul-ehero-bg">
        {/* Decorative: the title over it already names the event. */}
        <img
          src={event.banner_image ? imageUrl(event.banner_image) : HERO_BACKDROP}
          alt=""
          aria-hidden
        />
      </div>
      <div className="ul-ehero-wash" />

      <div className="ul-container ul-ehero-inner">
        {/* Only flagged when it matters. An "upcoming" pill said nothing the
            countdown right below it did not already say. */}
        {past && <span className="ul-ehero-eyebrow">Past Event</span>}

        <h1 className="ul-ehero-title">{event.title}</h1>

        {/* The summary is not repeated here — it opens the About section, and
            showing it twice within one screen read as filler. */}

        {meta.length > 0 && (
          <div className="ul-ehero-meta">
            {meta.map((item, i) => (
              <span key={i}>
                {i > 0 && <span className="ul-ehero-meta-sep">|</span>}
                {item}
              </span>
            ))}
          </div>
        )}

        {/* A countdown on a finished event would sit at zero forever. */}
        {!past && event.starts_at && <EventCountdown startsAt={event.starts_at} />}

        {past ? (
          <p className="ul-ehero-ended">This event has ended.</p>
        ) : (
          <EventActionButtons variant="hero" />
        )}
      </div>
    </section>
  );
}
