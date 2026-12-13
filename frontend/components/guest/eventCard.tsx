import Image from "next/image";
import Link from "@/components/layout/siteLink";
import { imageUrl, type EventItem } from "@/utils/api";
import { formatEventDate, isPast, parseEventDate } from "@/utils/format";

function dayBadge(iso: string | null): { day: string; month: string } {
  const d = parseEventDate(iso);
  if (!d) return { day: "TBD", month: "" };
  return {
    day: String(d.getDate()),
    month: d.toLocaleDateString(undefined, { month: "short" }),
  };
}

export default function EventCard({
  event,
  solo = false,
}: {
  event: EventItem;
  /** The only card in the listing: cap its width so it does not stretch. */
  solo?: boolean;
}) {
  // The server decides all three of these — it enforces the same rules on POST,
  // so recomputing them here could show a button the API then refuses. isPast()
  // is only a fallback for a cached payload predating those fields.
  const past = event.has_ended ?? isPast(event.starts_at);
  const canRegister = event.accepts_registrations ?? !past;
  const closedReason = event.registration_closed_reason;

  // Feedback appears only once the event has actually happened. Closing
  // sign-ups early is not the same thing: an event whose date is still ahead
  // has nothing to give feedback on, and offering it there — even greyed out —
  // reads as a broken control rather than a "not yet".
  const showFeedback = past && event.feedback_enabled;

  const HideVolunteer = past && event.volunteers_enabled;


  type Action = {
    key: string;
    icon: string;
    label: string;
    /** Absent means inert: rendered as a disabled span rather than a link. */
    href?: string;
    title?: string;
    /** Outlined rather than solid, so one button stays the primary call. */
    ghost?: boolean;
  };

  const isPopup = event.event_type === "popup";

  const actions: Action[] = canRegister
    ? [
        {
          key: "register",
          icon: "flaticon-fast-forward-double-right-arrows-symbol",
          label: isPopup ? "Register as Guest" : "Register Now",
          // A pop-up card lands straight on the open registration form, since
          // the button already said which kind of registration it is.
          href: isPopup
            ? `/events/${event.slug}?register=1`
            : `/events/${event.slug}`,
        },
      ]
    : [
        {
          key: "closed",
          icon: "bi bi-lock-fill",
          label:
            closedReason === "ended" ? "Event Ended" : "Registration Closed",
          // No href — closed is a statement, not somewhere to go.
          title:
            closedReason === "ended"
              ? "This event has already taken place."
              : "Registration for this event has closed.",
        },
      ];

  // Pop-up markets take vendors too. Their sign-ups have their own switch, so
  // this can show even after guest registration has closed.
  if (isPopup && event.accepts_vendor_registrations) {
    actions.push({
      key: "vendor",
      icon: "bi bi-shop",
      label: "Register as Vendor",
      // Opens the event page with the vendor form already showing.
      href: `/events/${event.slug}?vendor=1`,
    });
  }

  if (showFeedback) {
    actions.push({
      key: "feedback",
      icon: "bi bi-chat-square-text",
      label: "Submit Feedback",
      href: `/events/${event.slug}/feedback`,
      // Outlined, so it reads as the secondary action beside the solid
      // "Event Ended" statement it always sits next to.
      ghost: true,
    });
  }

  /* Giving stays open after an event has been and gone — a past edition can
     still be supported, and its costs do not stop when the doors close. The
     link opens the event page with the support panel already showing, so the
     card's own Donate button lands on a gift rather than on more reading.
     Outlined throughout: registering is the primary call while it is open, and
     the closed-state button is a statement this should not compete with. */
  // if (event.donations_enabled) {
  //   actions.push({
  //     key: "donate",
  //     icon: "bi bi-heart-fill",
  //     label: "Volunteer Now",
  //     href: `/events/${event.slug}?support=1`,
  //     ghost: true,
  //   });
  // }

  /* Volunteer section for supporting an event it closes 
  only when the event itself os closed or the event data is rached*/
  // Pop-up markets only offer guest and vendor registration.
  if (!showFeedback && !isPopup) {
    if (event.volunteers_enabled) {
    actions.push({
      key: "volunteer",
      icon: "bi bi-hand-index-fill",
      label: "Volunteer Now",
      href: `/volunteer`,
      ghost: true,
    });
  }  }

  const badge = dayBadge(event.starts_at);

  return (
    <div
      className="col wow animate__fadeInUp"
      style={solo ? { maxWidth: 620 } : undefined}
    >
      <div className="ul-event ul-event--inner">
        <div className="ul-event-img">
          {/* Capped at 272px wide by CSS, except below 479px where the card
              goes full width. Sizing for that keeps the phone image sharp
              without shipping a large file to desktop. */}
          <Image
            src={imageUrl(event.banner_image)}
            alt={event.title}
            fill
            sizes="(max-width: 479px) 100vw, 272px"
          />
          <span className="date">
            {badge.day} <span>{badge.month}</span>
          </span>
        </div>
        <div className="ul-event-txt">
          <h3 className="ul-event-title">
            <Link href={`/events/${event.slug}`}>{event.title}</Link>
          </h3>
          {/* Clamped to one line in CSS rather than trimmed here, so the cut
              follows the column width. `title` keeps the full text reachable. */}
          {event.summary && (
            <p className="ul-event-descr" title={event.summary}>
              {event.summary}
            </p>
          )}

          <div className="ul-event-info">
            <span className="ul-event-info-title">Date</span>
            <p className="ul-event-info-descr">
              {formatEventDate(event.starts_at)}
            </p>
          </div>

          {event.venue && (
            <div className="ul-event-info">
              <span className="ul-event-info-title">Venue</span>
              <p className="ul-event-info-descr">{event.venue}</p>
            </div>
          )}

          {/* An action without an href is inert, and renders as a span rather
              than a disabled link — which is not a real thing in HTML: a span
              cannot be focused, followed, or opened in a new tab. */}
          <div className="ul-event-card-actions">
            {actions.map((a) =>
              a.href ? (
                <Link
                  key={a.key}
                  href={a.href}
                  className={`ul-btn${a.ghost ? " ul-btn--ghost" : ""}`}
                >
                  <i className={a.icon} />
                  {a.label}
                </Link>
              ) : (
                <span
                  key={a.key}
                  className="ul-btn ul-btn--disabled"
                  aria-disabled="true"
                  title={a.title}
                >
                  <i className={a.icon} />
                  {a.label}
                </span>
              )
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
