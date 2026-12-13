import { notFound } from "next/navigation";
import type { Metadata } from "next";

import Link from "@/components/layout/siteLink";
import { PROGRAMMES, findProgramme, programmeHref } from "@/data/programmes";
import Styles from "@/components/guest/programme.module.css";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return PROGRAMMES.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const programme = findProgramme((await params).slug);
  if (!programme) return {};
  return {
    title: `${programme.title} | Koje Initiative`,
    description: programme.tagline,
  };
}

const Arrow = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 12h14" /><path d="m12 5 7 7-7 7" />
  </svg>
);

export default async function ProgrammePage({ params }: Props) {
  const programme = findProgramme((await params).slug);
  if (!programme) notFound();

  const others = PROGRAMMES.filter((p) => p.slug !== programme.slug);
  const [g1, g2, g3, g4] = programme.gallery;
  const badge = programme.facts[programme.facts.length - 1];

  return (
    <main className={Styles.page}>
      {/* hero */}
      <section className={Styles.hero} style={{ backgroundImage: `url(${programme.image})` }}>
        <div className="ul-container">
          <div className={Styles.heroInner}>
            <span className={Styles.pill}>Koje Initiative Programme</span>
            <h1 className={Styles.heroTitle}>{programme.title}</h1>
            <p className={Styles.heroTagline}>{programme.tagline}</p>
            <div className={Styles.btns}>
              <Link href="/events" className="ul-btn">
                <i className="flaticon-fast-forward-double-right-arrows-symbol"></i> Upcoming Events
              </Link>
              <Link href="/partner" className={`ul-btn ${Styles.btnLight}`}>
                <i className="flaticon-fast-forward-double-right-arrows-symbol"></i> Partner With Us
              </Link>
            </div>
            <div className={Styles.crumbs}>
              <Link href="/">Home</Link>
              <span>/</span>
              <span>{programme.title}</span>
            </div>
          </div>
        </div>
      </section>

      {/* key facts, overlapping the hero */}
      <div className={`ul-container ${Styles.factsWrap}`}>
        <div className={Styles.facts}>
          {programme.facts.map((f) => (
            <div className={Styles.fact} key={f.label}>
              <span>{f.label}</span>
              <strong>{f.value}</strong>
            </div>
          ))}
        </div>
      </div>

      {/* overview */}
      <section className="ul-section-spacing">
        <div className="ul-container">
          <div className="row align-items-center gy-5 gx-lg-5">
            <div className="col-lg-6 order-lg-2">
              <div className={Styles.collage}>
                <img src={g1 ?? programme.image} alt={programme.title} className={Styles.collageMain} />
                {g2 && <img src={g2} alt="" className={Styles.collageSmall} />}
                {badge && (
                  <div className={Styles.badge}>
                    <span>{badge.label}</span>
                    <strong>{badge.value}</strong>
                  </div>
                )}
              </div>
            </div>
            <div className="col-lg-6 order-lg-1">
              <span className="ul-section-sub-title">About The Programme</span>
              <h2 className="ul-section-title">What {programme.title} Is About</h2>
              <p className={Styles.lead}>{programme.tagline}</p>
              {programme.paragraphs.map((p, i) => (
                <p className="ul-section-descr" key={i}>{p}</p>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* why join */}
      <section
        className={`ul-section-spacing ${Styles.dark}`}
        style={g3 ? { backgroundImage: `url(${g3})` } : undefined}
      >
        <div className="ul-container">
          <div className="ul-section-heading text-center justify-content-center">
            <div>
              <span className="ul-section-sub-title">What To Expect</span>
              <h2 className="ul-section-title">Why Be Part Of It</h2>
            </div>
          </div>
          <div className={`row row-cols-lg-4 row-cols-sm-2 row-cols-1 gy-4 ${Styles.pointsRow}`}>
            {programme.highlights.map((h, i) => (
              <div className="col" key={h}>
                <div className={Styles.point}>
                  <span className={Styles.pointNum}>{String(i + 1).padStart(2, "0")}</span>
                  <p>{h}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* gallery */}
      <section className="ul-section-spacing">
        <div className="ul-container">
          <div className="ul-section-heading text-center justify-content-center">
            <div>
              <span className="ul-section-sub-title">Moments</span>
              <h2 className="ul-section-title">From {programme.title}</h2>
            </div>
          </div>
          <div className={Styles.gallery}>
            {programme.gallery.map((src) => (
              <div className={Styles.galleryItem} key={src}>
                <img src={src} alt={programme.title} />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* call to action */}
      <section className="ul-section-spacing pt-0">
        <div className="ul-container">
          <div className={Styles.cta} style={{ backgroundImage: `url(${g4 ?? programme.image})` }}>
            <h2>Be Part Of {programme.title}</h2>
            <p>
              Join us as a guest, volunteer or partner and help us build platforms
              where African creativity can grow.
            </p>
            <div className={Styles.btns}>
              <Link href="/events" className="ul-btn">
                <i className="flaticon-fast-forward-double-right-arrows-symbol"></i> Upcoming Events
              </Link>
              <Link href="/volunteer" className={`ul-btn ${Styles.btnLight}`}>
                <i className="flaticon-fast-forward-double-right-arrows-symbol"></i> Volunteer
              </Link>
              <Link href="/partner" className={`ul-btn ${Styles.btnLight}`}>
                <i className="flaticon-fast-forward-double-right-arrows-symbol"></i> Partner With Us
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* other programmes */}
      <section className="ul-section-spacing pt-0">
        <div className="ul-container">
          <div className="ul-section-heading text-center justify-content-center">
            <div>
              <span className="ul-section-sub-title">Koje Initiative</span>
              <h2 className="ul-section-title">Explore Our Other Programmes</h2>
            </div>
          </div>
          <div className={`row row-cols-lg-3 row-cols-md-2 row-cols-1 gy-4 justify-content-center ${Styles.scrollRow}`}>
            {others.map((p) => (
              <div className="col" key={p.slug}>
                <Link href={programmeHref(p.slug)} className={Styles.card}>
                  <div className={Styles.cardImg}>
                    <img src={p.image} alt={p.title} />
                  </div>
                  <div className={Styles.cardBody}>
                    <h3>{p.title}</h3>
                    <p>{p.tagline}</p>
                    <span className={Styles.cardLink}>View programme <Arrow /></span>
                  </div>
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
