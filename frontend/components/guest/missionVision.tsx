type MissionVisionProps = {
  mission?: string;
  missionPoints?: string[];
  vision?: string;
  /* Photo behind the purple Vision card. */
  image?: string;
};

/* Defaults are the Koje Group copy; the Koje Initiative about page passes its own.
   Layout: white Mission card (statement + numbered points) beside a purple
   Vision card laid over a photo. */
export const MissionVision = ({
  mission = "To build a leading African business ecosystem recognized for creativity, quality, innovation, and sustainable impact across industries and communities.",
  missionPoints = [
    "Celebrate African culture through quality fashion and craftsmanship.",
    "Deliver dependable manufacturing for businesses, schools and institutions.",
    "Give creatives and small businesses the platforms and support to grow.",
    "Create lasting value for our customers, partners and communities.",
  ],
  vision = "To create value through fashion, manufacturing, enterprise development, and innovative solutions that empower individuals, strengthen businesses, and contribute positively to society.",
  image = "/images/001.jpg",
}: MissionVisionProps) => {
  return (
    <section className="ul-mv">
      <div className="ul-container">
        <div className="ul-section-heading justify-content-center text-center wow animate__fadeInUp">
          <div>
            <span className="ul-section-sub-title">What Drives Us</span>
            <h2 className="ul-section-title">Our Mission & Vision</h2>
          </div>
        </div>

        <div className="ul-mv-grid">
          {/* Mission */}
          <div className="ul-mv-card ul-mv-card--mission wow animate__fadeInUp">
            <div className="ul-mv-head">
              <span className="ul-mv-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10" /><circle cx="12" cy="12" r="6" /><circle cx="12" cy="12" r="2" />
                </svg>
              </span>
              <h3 className="ul-mv-title">Our Mission</h3>
            </div>
            <p className="ul-mv-statement">{mission}</p>

            {missionPoints.length > 0 && (
              <ol className="ul-mv-points">
                {missionPoints.map((point, i) => (
                  <li key={point}>
                    <span className="num">{String(i + 1).padStart(2, "0")}</span>
                    <span>{point}</span>
                  </li>
                ))}
              </ol>
            )}
          </div>

          {/* Vision */}
          <div className="ul-mv-card ul-mv-card--vision wow animate__fadeInUp" style={{ backgroundImage: `url(${image})` }}>
            <div className="ul-mv-head">
              <span className="ul-mv-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M2.06 12.35a1 1 0 0 1 0-.7 10.75 10.75 0 0 1 19.88 0 1 1 0 0 1 0 .7 10.75 10.75 0 0 1-19.88 0" /><circle cx="12" cy="12" r="3" />
                </svg>
              </span>
              <h3 className="ul-mv-title">Our Vision</h3>
            </div>
            <p className="ul-mv-statement ul-mv-statement--big">{vision}</p>
          </div>
        </div>
      </div>
    </section>
  );
};
