/* eslint-disable @next/next/no-img-element -- static photos and the theme vector */
import { BulkTypeButton } from "./bulkTiles";
import S from "./originals.module.css";

/**
 * Sections shared by the Uniforms and Bulk Order pages, so both read as
 * one family with the Originals home.
 */

type Point = { icon: string; title: string; text: string };

/** Two overlapping photos beside a heading and four icon points. */
export function WhyBlock({
  sub,
  title,
  text,
  points,
  photos,
  cta,
}: {
  sub: string;
  title: string;
  text: string;
  points: Point[];
  photos: [{ src: string; alt: string }, { src: string; alt: string }];
  cta?: { type: string; label: string };
}) {
  return (
    <section className="ul-section-spacing pt-0">
      <div className="ul-container">
        <div className="row gy-5 align-items-center">
          <div className="col-lg-6">
            <div className={S.bulkPhotos}>
              <img src={photos[0].src} alt={photos[0].alt} />
              <img src={photos[1].src} alt={photos[1].alt} />
            </div>
          </div>
          <div className="col-lg-6">
            <span className="ul-section-sub-title">{sub}</span>
            <h2 className="ul-section-title">{title}</h2>
            <p className="ul-section-descr">{text}</p>
            <div className={S.forGrid}>
              {points.map((n) => (
                <div className={S.need} key={n.title}>
                  <span className={S.needIcon}>
                    <i className={`bi ${n.icon}`} />
                  </span>
                  <div>
                    <b>{n.title}</b>
                    <span>{n.text}</span>
                  </div>
                </div>
              ))}
            </div>
            {cta && (
              <div className="mt-4">
                <BulkTypeButton type={cta.type}>
                  <i className="flaticon-fast-forward-double-right-arrows-symbol" /> {cta.label}
                </BulkTypeButton>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

/** The dark "How It Works" band, like the Originals home. */
export function ProcessBand({ title, steps }: { title: string; steps: { title: string; text: string }[] }) {
  return (
    <section className="ul-events ul-section-spacing">
      <div className="ul-container">
        <div className="ul-section-heading align-items-center">
          <div className="left">
            <span className="ul-section-sub-title">How It Works</span>
            <h2 className="ul-section-title text-white">{title}</h2>
          </div>
          <a href="#request" className="ul-btn">
            <i className="flaticon-fast-forward-double-right-arrows-symbol" /> Request A Quote
          </a>
        </div>

        <div className={S.process}>
          {steps.map((s, i) => (
            <div className={S.processStep} key={s.title}>
              <span className={S.processNum}>0{i + 1}</span>
              <h3 className={S.processTitle}>{s.title}</h3>
              <p className={S.processText}>{s.text}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="ul-events-vectors">
        <img src="/assets/img/events-vector-2.svg" alt="" className="vector-2" />
      </div>
    </section>
  );
}

/** A photo-and-panel card pointing to the other page (Uniforms ↔ Bulk Order). */
export function CrossLink({
  sub,
  title,
  text,
  href,
  label,
  image,
  chips,
}: {
  sub: string;
  title: string;
  text: string;
  href: string;
  label: string;
  image: string;
  chips: { icon: string; label: string }[];
}) {
  return (
    <section className="ul-section-spacing">
      <div className="ul-container">
        <div className={S.crossLink}>
          <div className={S.crossLinkMedia}>
            <img src={image} alt="" loading="lazy" />
          </div>
          <div className={S.crossLinkBody}>
            <span className="ul-section-sub-title">{sub}</span>
            <h3 className={S.crossLinkTitle}>{title}</h3>
            <p>{text}</p>
            <ul className={S.crossLinkChips}>
              {chips.map((c) => (
                <li key={c.label}>
                  <i className={`bi ${c.icon}`} /> {c.label}
                </li>
              ))}
            </ul>
            <a href={href} className="ul-btn">
              <i className="flaticon-fast-forward-double-right-arrows-symbol" /> {label}
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
