/* eslint-disable @next/next/no-img-element -- decorative theme vector */
import type { Metadata } from "next";
import Link from "@/components/layout/siteLink";
import BreadCrumbs from "@/components/guest/breadCrumbs";
import { MEASURING_TIPS, ORIGINALS_BASE } from "@/data/originals";
import VideoGuide from "@/components/guest/originals/videoGuide";
import MeasurementSteps from "@/components/guest/originals/measurementSteps";
import S from "@/components/guest/originals/originals.module.css";

export const metadata: Metadata = {
  title: "How To Measure Yourself | Koje Originals",
  description: "Step-by-step guide and video on taking your own measurements for a Koje Originals bespoke outfit.",
};

const NEEDS = [
  { icon: "bi-rulers", title: "A soft tape", text: "A tailor's tape, not a metal one." },
  { icon: "bi-people", title: "A friend", text: "For shoulders, back and lengths." },
  { icon: "bi-person-check", title: "Fitted clothing", text: "Or measure over underwear." },
];

export default function MeasurementsPage() {
  return (
    <main>
      <BreadCrumbs title="How To Measure" />

      {/* video + what you need */}
      <section className="ul-section-spacing">
        <div className="ul-container">
          <div className="row gy-5 align-items-center">
            <div className="col-lg-7">
              <VideoGuide />
            </div>
            <div className="col-lg-5">
              <span className="ul-section-sub-title">Watch First</span>
              <h2 className="ul-section-title">Ten Minutes To A Perfect Fit</h2>
              <p className="ul-section-descr">
                The video walks through every measurement in the same order as the guide below. Measure in centimetres
                or inches, whichever you prefer.
              </p>
              <div className={S.needs}>
                {NEEDS.map((n) => (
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
            </div>
          </div>
        </div>
      </section>

      {/* tips — dark band, like the Originals home; read before measuring */}
      <section className="ul-events ul-section-spacing">
        <div className="ul-container">
          <div className="ul-section-heading align-items-center">
            <div className="left">
              <span className="ul-section-sub-title">Before You Start</span>
              <h2 className="ul-section-title text-white">Tips For Accurate Measurements</h2>
            </div>
          </div>

          <div className={`${S.process} ${S.process3}`}>
            {MEASURING_TIPS.map((t, i) => (
              <div className={S.processStep} key={t}>
                <span className={S.processNum}>0{i + 1}</span>
                <p className={S.processText} style={{ color: "rgba(255,255,255,0.85)", fontSize: 15.5 }}>
                  {t}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="ul-events-vectors">
          <img src="/assets/img/events-vector-2.svg" alt="" className="vector-2" />
        </div>
      </section>
      {/* the guide */}
      <section className="ul-section-spacing">
        <div className="ul-container">
          <div className="ul-section-heading align-items-center">
            <div className="left">
              <span className="ul-section-sub-title">Step By Step</span>
              <h2 className="ul-section-title">Each Measurement, Explained</h2>
            </div>
          </div>
          <MeasurementSteps />

          <div className="text-center mt-5">
            <Link href={`${ORIGINALS_BASE}/collections`} className="ul-btn">
              <i className="flaticon-fast-forward-double-right-arrows-symbol" /> Got Your Measurements? Choose An Outfit
            </Link>
          </div>
        </div>
      </section>

    </main>
  );
}
