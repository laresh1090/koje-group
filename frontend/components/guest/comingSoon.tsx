import Link from "@/components/layout/siteLink";
import BreadCrumbs from "@/components/guest/breadCrumbs";

const highlights = [
  {
    icon: "flaticon-fast-forward-double-right-arrows-symbol",
    title: "Being Crafted",
    text: "Our team is building this experience with care.",
  },
  {
    icon: "flaticon-calendar",
    title: "Almost Ready",
    text: "It will be live very soon — stay tuned.",
  },
  {
    icon: "flaticon-mail",
    title: "Stay Updated",
    text: "Subscribe to our newsletter to hear it first.",
  },
];

type ComingSoonProps = {
  /** Page name shown in the breadcrumb bar, e.g. "Koje Originals". */
  title: string;
};

/**
 * The placeholder body used by every not-yet-built section.
 *
 * Each of those sections keeps its own real URL (`/koje-originals`, `/media`, …)
 * rather than redirecting to a shared `/coming-soon` route, so the header tab
 * for that section still matches the pathname and renders as active.
 */
export default function ComingSoon({ title }: ComingSoonProps) {
  return (
    <main>
      <BreadCrumbs title={title} />

      <section className="ul-404 ul-section-spacing text-center">
        <div className="ul-404-container">
          <span className="ul-section-sub-title">Stay tuned</span>
          <h2 className="ul-section-title">{title} Is Coming Soon</h2>
          <p>
            We&apos;re putting the finishing touches on this part of the Koje
            Group experience. Check back shortly — great things are on the way.
          </p>

          <div
            className="row ul-bs-row row-cols-md-3 row-cols-1 gy-4"
            style={{ maxWidth: 820, margin: "clamp(24px, 3vw, 44px) auto" }}
          >
            {highlights.map((h) => (
              <div className="col" key={h.title}>
                <div className="ul-coming-soon-card">
                  <div className="icon">
                    <i className={h.icon} />
                  </div>
                  <h3>{h.title}</h3>
                  <p>{h.text}</p>
                </div>
              </div>
            ))}
          </div>

          <div
            style={{
              display: "flex",
              gap: "0.75rem",
              justifyContent: "center",
              flexWrap: "wrap",
            }}
          >
            <Link href="/" className="ul-btn">
              <i className="flaticon-fast-forward-double-right-arrows-symbol" />{" "}
              Back to Home
            </Link>
            <Link href="/events" className="ul-btn ul-btn--outline">
              Explore Our Events
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
