/* eslint-disable @next/next/no-img-element -- decorative theme vector */
import type { Metadata } from "next";
import Link from "@/components/layout/siteLink";
import CarouselSlider from "@/components/guest/carouselslider";
import { ORIGINALS_BASE } from "@/data/originals";
import { CollectionTiles, FeaturedOutfits } from "@/components/guest/originals/originalsHomeSections";
import S from "@/components/guest/originals/originals.module.css";

export const metadata: Metadata = {
  title: "Koje Originals | Bespoke Afrocentric Fashion",
  description:
    "Bespoke Afrocentric outfits made to your measurements. Browse the collection, choose your fabric, send your measurements and we make it for you.",
};

const carouselItems = {
  images: ["/images/i/k009.jpg","/images/i/37.jpg", "/images/i/k007.jpg", "/images/i/19.jpg"],
  content1: "Koje Originals · Bespoke Fashion",
  content2: "Tailored To You, Made With Purpose",
  content3:
    "Bespoke Afrocentric outfits cut to your measurements, in the fabric you choose, and finished by hand. Pick a design, send your measurements, and we make it for you.",
  btnText: "Explore the Collection",
};

const STEPS = [
  { title: "Pick a Design", text: "Browse the collection and choose the outfit you love." },
  { title: "Choose Your Fabric", text: "Every fabric shows its own price, so you know what to expect." },
  { title: "Send Measurements", text: "Measure yourself with our guide, upload ones you have, or book a fitting." },
  { title: "We Make It", text: "We confirm price and payment with you, then tailor it just for you." },
];

export default function KojeOriginalsPage() {
  return (
    <main>
      <CarouselSlider items={carouselItems} targetId="collections" imagePosition="center 12%" />

      {/* shop by collection */}
      <section className="ul-section-spacing" id="collections">
        <div className="ul-container">
          <div className="ul-section-heading align-items-center">
            <div className="left">
              <span className="ul-section-sub-title">Our Collections</span>
              <h2 className="ul-section-title">Shop By Collection</h2>
            </div>
            <Link href={`${ORIGINALS_BASE}/collections`} className="ul-btn">
              <i className="flaticon-fast-forward-double-right-arrows-symbol" /> View All Designs
            </Link>
          </div>

          <CollectionTiles />
        </div>
      </section>

      {/* how it works — dark band, like the home page's events section */}
      <section className="ul-events ul-section-spacing">
        <div className="ul-container">
          <div className="ul-section-heading align-items-center">
            <div className="left">
              <span className="ul-section-sub-title">How It Works</span>
              <h2 className="ul-section-title text-white">From Idea To Perfect Fit</h2>
            </div>
            <Link href={`${ORIGINALS_BASE}/measurements`} className="ul-btn">
              <i className="flaticon-fast-forward-double-right-arrows-symbol" /> How To Measure
            </Link>
          </div>

          <div className={S.process}>
            {STEPS.map((s, i) => (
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

      {/* featured designs */}
      <section className="ul-section-spacing">
        <div className="ul-container">
          <div className="ul-section-heading align-items-center">
            <div className="left">
              <span className="ul-section-sub-title">Featured</span>
              <h2 className="ul-section-title">Customer Favourites</h2>
            </div>
            <Link href={`${ORIGINALS_BASE}/collections`} className="ul-btn">
              <i className="flaticon-fast-forward-double-right-arrows-symbol" /> View Full Collection
            </Link>
          </div>

          <FeaturedOutfits />
        </div>
      </section>
    </main>
  );
}
