import { cache } from "react";
import { notFound } from "next/navigation";
import Link from "@/components/layout/siteLink";
import type { Metadata } from "next";
import { API_URL, imageUrl, type EventItem } from "@/utils/api";
import { formatEventDate, formatEventTime, isPast } from "@/utils/format";
import EventHero from "@/components/guest/eventHero";
import EventRegisterModal from "@/components/guest/eventRegisterModal";
import { EventActionsProvider } from "@/components/guest/eventActionsContext";
import EventActionButtons from "@/components/guest/eventActionButtons";
import EventSupportModal from "@/components/guest/eventSupportModal";
import EventVolunteerModal from "@/components/guest/eventVolunteerModal";
// Same look as the Koje Initiative programme pages.
import Styles from "@/components/guest/programme.module.css";

// Fetch a single published event by slug (server-side, no auth needed).
// Wrapped in React.cache so generateMetadata and the page share one request.
const getEvent = cache(async (slug: string): Promise<EventItem | null> => {
  const res = await fetch(`${API_URL}/events/${slug}`, {
    headers: { Accept: "application/json" },
    // Always read live data so admin edits show up immediately rather than
    // after a cache window (which previously required a hard refresh).
    cache: "no-store",
  });
  if (!res.ok) return null;
  const json = (await res.json()) as { data: EventItem };
  return json.data;
});

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const event = await getEvent(slug);
  if (!event) return { title: "Event not found | Koje Group" };

  return {
    title: `${event.title} | Koje Group`,
    description: event.summary ?? undefined,
    openGraph: {
      title: event.title,
      description: event.summary ?? undefined,
      images: [imageUrl(event.banner_image)],
      type: "website",
    },
  };
}

export default async function EventDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { slug } = await params;
  // `?support=1` arrives from the Donate button on an event card, and opens
  // the support panel straight away rather than landing on the page above it.
  const query = await searchParams;
  const wantsSupport = query.support === "1";
  // `?register=1` arrives from "Register as Guest" on an event card.
  const wantsRegister = query.register === "1";
  // `?vendor=1` arrives from "Register as Vendor" on a pop-up market's card.
  const wantsVendor = query.vendor === "1";
  const event = await getEvent(slug);

  if (!event) notFound();

  // The server decides whether an event is over and whether it still takes
  // sign-ups — it enforces the same rules on POST, so recomputing them here
  // could show a button the API then refuses. isPast() is only a fallback for
  // a cached payload predating those fields.
  const past = event.has_ended ?? isPast(event.starts_at);
  const closedReason = event.registration_closed_reason;

  const timeRange = event.starts_at
    ? `${formatEventTime(event.starts_at)}${
        event.ends_at ? ` – ${formatEventTime(event.ends_at)}` : ""
      }`
    : "TBA";

  // Split the description into paragraphs for nicer reading.
  const paragraphs = (event.description ?? "")
    .split(/\n{2,}|\r\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  // Admin-managed bullets. Events created before this field existed fall back
  // to the previous generic list so no live page loses the section.
  const expectations =
    event.expectations && event.expectations.length > 0
      ? event.expectations
      : [
          "An engaging, professionally organised Koje Group experience",
          "Networking with creatives, entrepreneurs, and industry guests",
          "Live moments, highlights, and memorable interactions",
          ...(event.venue ? [`Hosted at ${event.venue}`] : []),
          "A warm confirmation email once you register",
        ];

  // Deliberately few tiles: Address duplicated Venue on every real event, and
  // Organiser is always "Koje Group", so both were noise.
  const details = [
    {
      icon: "bi bi-calendar-event",
      label: "Date",
      value: formatEventDate(event.starts_at) || "TBA",
    },
    { icon: "bi bi-clock", label: "Time", value: timeRange },
    event.venue || event.address
      ? {
          icon: "bi bi-geo-alt",
          label: "Venue",
          value: event.venue || (event.address as string),
        }
      : null,
    {
      icon: "bi bi-broadcast",
      label: "Status",
      value: past
        ? "Ended"
        : closedReason === "closed"
          ? "Registration Closed"
          : event.is_full
            ? "Fully Booked"
            : "Upcoming",
    },
  ].filter(Boolean) as { icon: string; label: string; value: string }[];

  const bannerSrc = event.banner_image
    ? imageUrl(event.banner_image)
    : "/images/two.jpg";

  // A full event still takes registrations — capacity is a planning number, not
  // a cap the door enforces. Registration closes when the event ends, when the
  // team closes it by hand, or when its closing time passes.
  const canRegister = event.accepts_registrations ?? !past;

  return (
    <EventActionsProvider
      canRegister={canRegister}
      closedReason={closedReason}
      donationsEnabled={event.donations_enabled}
      volunteersEnabled={event.volunteers_enabled}
      accounts={event.donation_accounts ?? []}
      initialPanel={
        wantsSupport
          ? "support"
          : wantsRegister
            ? "register"
            : wantsVendor
              ? "vendor"
              : null
      }
      isPopup={event.event_type === "popup"}
      vendorRegisterHref={
        event.accepts_vendor_registrations
          ? `/events/${event.slug}/vendor-register`
          : null
      }
    >
      <main className={Styles.page}>
        <EventHero event={event} past={past} />

        {/* One instance each, driven by the shared context, so the hero, the
            sidebar and the closing CTA all open the same modal rather than
            each rendering their own copy. */}
        <EventRegisterModal
          slug={event.slug}
          title={event.title}
          isFull={event.is_full}
          successTitle={event.registration_success_title}
          successBody={event.registration_success_body}
        />
        {event.event_type === "popup" && (
          <EventRegisterModal
            slug={event.slug}
            title={event.title}
            isFull={false}
            kind="vendor"
            successTitle={event.vendor_success_title}
            successBody={event.vendor_success_body}
          />
        )}
        <EventSupportModal slug={event.slug} title={event.title} />
        <EventVolunteerModal slug={event.slug} title={event.title} />

        {/* ---- Key facts, overlapping the bottom of the hero ---- */}
        <div className={`ul-container ${Styles.factsWrap}`}>
          <div className={Styles.facts}>
            {details.map((item) => (
              <div className={Styles.fact} key={item.label}>
                <span>{item.label}</span>
                <strong>{item.value}</strong>
              </div>
            ))}
          </div>
        </div>

        {/* ---- About: copy beside the event photo ---- */}
        <section className="ul-section-spacing">
          <div className="ul-container">
            <div className="row align-items-center gy-5 gx-lg-5">
              <div className="col-lg-6 order-lg-2">
                <div className={Styles.collage}>
                  <img src={bannerSrc} alt={event.title} className={Styles.collageMain} />
                  {details[0] && (
                    <div className={Styles.badge}>
                      <span>{details[0].label}</span>
                      <strong>{details[0].value}</strong>
                    </div>
                  )}
                </div>
              </div>
              <div className="col-lg-6 order-lg-1">
                <span className="ul-section-sub-title">About This Event</span>
                <h2 className="ul-section-title">{event.title}</h2>
                {event.summary && <p className={Styles.lead}>{event.summary}</p>}
                {paragraphs.length > 0 ? (
                  paragraphs.map((p, i) => (
                    <p className="ul-section-descr text-break" key={i}>{p}</p>
                  ))
                ) : (
                  <p className="ul-section-descr">
                    Full details for this event are coming soon. Register to be
                    the first to know.
                  </p>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* ---- What you'll take away: numbered points on a dark band ---- */}
        {expectations.length > 0 && (
          <section
            className={`ul-section-spacing ${Styles.dark}`}
            style={{ backgroundImage: `url(${bannerSrc})` }}
          >
            <div className="ul-container">
              <div className="ul-section-heading text-center justify-content-center">
                <div>
                  <span className="ul-section-sub-title">What To Expect</span>
                  <h2 className="ul-section-title">What You&rsquo;ll Take Away</h2>
                </div>
              </div>
              <div className={`row row-cols-lg-3 row-cols-sm-2 row-cols-1 gy-4 justify-content-center ${Styles.pointsRow}`}>
                {expectations.map((item, i) => (
                  <div className="col" key={i}>
                    <div className={Styles.point}>
                      <span className={Styles.pointNum}>{String(i + 1).padStart(2, "0")}</span>
                      <p>{item}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* ---- Closing CTA ---- */}
        <section className="ul-section-spacing">
          <div className="ul-container">
            <div
              className={`${Styles.cta} ul-ecta--photo`}
              style={{ backgroundImage: `url(${bannerSrc})` }}
            >
              {past ? (
                <>
                  <h2>This event has ended</h2>
                  <p>
                    {event.feedback_enabled
                      ? "Thank you to everyone who joined us. Tell us how it went — it shapes the next one."
                      : "Thank you to everyone who joined us. Browse what’s coming up next."}
                  </p>
                  <div className="ul-event-actions">
                    {/* Feedback leads while it is being collected: asking is
                        the point of this screen once the event is over. */}
                    {event.feedback_enabled && (
                      <Link
                        href={`/events/${event.slug}/feedback`}
                        className="ul-btn"
                      >
                        <i className="flaticon-fast-forward-double-right-arrows-symbol" />
                        Give Feedback
                      </Link>
                    )}
                    <Link
                      href="/events"
                      className={
                        event.feedback_enabled
                          ? "ul-btn ul-btn--outline"
                          : "ul-btn"
                      }
                    >
                      <i className="flaticon-fast-forward-double-right-arrows-symbol" />
                      See Upcoming Events
                    </Link>
                  </div>
                </>
              ) : closedReason === "closed" ? (
                <>
                  <h2>Registration has closed</h2>
                  <p>
                    We&rsquo;re no longer taking sign-ups for this one. If
                    you&rsquo;d still like to come,{" "}
                    <Link href="/contact">get in touch</Link> and we&rsquo;ll
                    see what we can do.
                  </p>
                  {/* Still rendered: donating and volunteering stay open even
                      once sign-ups have closed. It hides itself if neither is.
                      The closed Register button is suppressed here alone — the
                      heading above already says it. */}
                  <EventActionButtons variant="hero" showClosedRegister={false} />
                </>
              ) : (
                <>
                  <h2>
                    {event.is_full ? "This event is fully booked" : "Ready to join us?"}
                  </h2>
                  <p>
                    {event.is_full
                      ? "We're at capacity, but you can still register — we'll be in touch about your place."
                      : "Secure your spot in a minute. We'll email your confirmation straight away."}
                  </p>
                  <EventActionButtons variant="hero" />
                </>
              )}
            </div>
          </div>
        </section>
      </main>
    </EventActionsProvider>
  );
}
