"use client";

import { useState } from "react";

export type Partner = {
  name: string;
  /** Logo file under /public/images/partners/. Until the real file is dropped
   *  in, the marquee falls back to a set name plate so nothing looks broken. */
  logo?: string;
  /** Optional link to the partner's site. */
  href?: string;
};

type Props = {
  partners: Partner[];
  subtitle?: string;
  title?: string;
};

function PartnerLogo({ partner }: { partner: Partner }) {
  /* A logo path can be configured before the file is actually added. Rather
     than render a broken image, fall back to the name plate on load error. */
  const [failed, setFailed] = useState(false);

  const inner =
    partner.logo && !failed ? (
      <img
        src={partner.logo}
        alt={partner.name}
        loading="lazy"
        onError={() => setFailed(true)}
      />
    ) : (
      <span className="koje-partner-name">{partner.name}</span>
    );

  return partner.href ? (
    <a
      className="koje-partner"
      href={partner.href}
      target="_blank"
      rel="noopener noreferrer"
      title={partner.name}
    >
      {inner}
    </a>
  ) : (
    <div className="koje-partner" title={partner.name}>
      {inner}
    </div>
  );
}

/**
 * Auto-scrolling partner marquee.
 *
 * The list is rendered twice inside the moving track: when the first copy has
 * slid exactly its own width the animation resets, and the second copy is
 * sitting where the first started — so the loop has no visible seam. The
 * duplicate is aria-hidden so screen readers hear each partner once.
 */
export default function Partners({
  partners,
  subtitle = "Our Partners",
  title = "Proudly Partnered With",
}: Props) {
  return (
    <section className="ul-section-spacing koje-partners koje-band-tint">
      <div className="ul-container">
        <div className="ul-section-heading justify-content-center text-center wow animate__fadeInUp">
          <div>
            <span className="ul-section-sub-title">{subtitle}</span>
            <h2 className="ul-section-title">{title}</h2>
          </div>
        </div>
      </div>

      {/* Full-bleed: the track runs edge to edge, not inside the container. */}
      <div className="koje-marquee">
        <div className="koje-marquee-track">
          <div className="koje-marquee-group">
            {partners.map((partner) => (
              <PartnerLogo key={partner.name} partner={partner} />
            ))}
          </div>
          {/* Second copy is decorative — it exists only to make the loop
              seamless, so it is hidden from assistive tech. */}
          <div className="koje-marquee-group" aria-hidden="true">
            {partners.map((partner) => (
              <PartnerLogo key={`dupe-${partner.name}`} partner={partner} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
