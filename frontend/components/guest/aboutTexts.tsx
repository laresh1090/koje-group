import type { ReactNode } from "react";
import Link from "@/components/layout/siteLink";

export type AboutFeature = { title: string; text: string; icon: ReactNode };

type AboutTextsProps = {
  subTitle?: string;
  title?: string;
  paragraphs?: string[];
  /* Part of the title to colour purple, e.g. "Creating Impact." */
  titleAccent?: string;
  /* Small icon cards under the text (home pages). Best in fours (2 x 2). */
  features?: AboutFeature[];
  /* Main (large) photo and the smaller overlapping one. */
  image?: string;
  image2?: string;
  imageAlt?: string;
  stat?: { number: string; text: string } | null;
  /* Hidden on /about itself — a "Learn More" there would link to the same page. */
  showButton?: boolean;
  buttonText?: string;
  buttonLink?: string;
};

/* Defaults are the Koje Group copy, so the home page can render <AboutTexts />
   bare; other pages override whichever props they need.
   Compact layout: two-photo collage on the left, text on the right. */
export const AboutTexts = ({
  subTitle = "About Us",
  title = "Building Businesses, Empowering People, Creating Impact.",
  paragraphs = [
    "Koje Group works across fashion, apparel manufacturing, retail and enterprise development. Through our arms we make products, deliver services and open doors for individuals, brands and communities to grow.",
  ],
  titleAccent = "Creating Impact.",
  features = [],
  image = "/images/three.jpg",
  image2 = "/images/two.jpg",
  imageAlt = "Koje Group",
  stat = { number: "08+", text: "Years of Creativity & Craftsmanship" },
  showButton = true,
  buttonText = "Learn More",
  buttonLink = "/about",
}: AboutTextsProps) => {
  const accentAt = titleAccent ? title.lastIndexOf(titleAccent) : -1;
  return (
    <section className="ul-about-x wow animate__fadeInUp">
      <div className="ul-container">
        <div className="ul-about-x-grid">
          <div className="ul-about-x-media">
            <div className="ul-about-x-img ul-about-x-img--main">
              <img src={image} alt={imageAlt} />
            </div>
            {image2 && (
              <div className="ul-about-x-img ul-about-x-img--small">
                <img src={image2} alt="" />
              </div>
            )}
            {stat && (
              <div className="ul-about-x-stat">
                <span className="number">{stat.number}</span>
                <span className="txt">{stat.text}</span>
              </div>
            )}
          </div>

          <div className="ul-about-x-body">
            <span className="ul-section-sub-title">{subTitle}</span>
            <h2 className="ul-about-x-title">
              {accentAt >= 0 ? (
                <>
                  {title.slice(0, accentAt)}
                  <span className="accent">{titleAccent}</span>
                  {title.slice(accentAt + titleAccent!.length)}
                </>
              ) : title}
            </h2>
            <div className="ul-about-x-copy">
              {paragraphs.map((p, i) => (
                <p className={i === 0 ? "ul-about-x-text ul-about-x-text--lead" : "ul-about-x-text"} key={i}>{p}</p>
              ))}
            </div>

            {features.length > 0 && (
              <ul className="ul-about-x-features">
                {features.map((f) => (
                  <li key={f.title}>
                    <span className="icon" aria-hidden="true">{f.icon}</span>
                    <span>
                      <strong>{f.title}</strong>
                      <span className="txt">{f.text}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}

            {showButton && (
              <Link href={buttonLink} className="ul-btn"><i className="flaticon-fast-forward-double-right-arrows-symbol"></i> {buttonText}</Link>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
