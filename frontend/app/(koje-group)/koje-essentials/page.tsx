/* eslint-disable @next/next/no-img-element -- decorative theme vector */
import type { Metadata } from "next";
import Link from "@/components/layout/siteLink";
import CarouselSlider from "@/components/guest/carouselslider";
import { BestSellers, CategoryTiles, NewArrivals } from "@/components/guest/essentials/homeSections";
import { CONTACT_HREF_ESS, SHOP_HREF, shopHref } from "@/data/essentials";
import O from "@/components/guest/originals/originals.module.css";

export const metadata: Metadata = {
  title: "Koje Essentials | Ready-To-Wear Fashion",
  description:
    "Shop Koje Essentials: contemporary Afrocentric ready-to-wear for men and women. Buy online, pay securely, get it delivered or pick it up.",
};

const carouselItems = {
  images: ["/images/i/k009.jpg", "/images/i/19.jpg", "/images/i/38.jpg", "/images/i/28.jpg"],
  content1: "Koje Essentials · Ready-To-Wear",
  content2: "Everyday Style, Ready When You Are",
  content3:
    "Contemporary Afrocentric pieces for men and women, ready to wear today. Pick your size, pay online, and we deliver to your door or you pick it up.",
  btnText: "Shop The Collection",
};

const STEPS = [
  { title: "Pick Your Piece", text: "Browse men's and women's ready-to-wear and choose your size." },
  { title: "Pay Securely", text: "Check out as a guest and pay by card, transfer or USSD." },
  { title: "Delivery or Pickup", text: "We bring it to your door, or you collect it from a pickup point." },
  { title: "Wear It", text: "Not the right size? Contact us and we'll help you sort it." },
];

export default function KojeEssentialsPage() {
  return (
    <main>
      <CarouselSlider items={carouselItems} targetId="categories" imagePosition="center 15%" />

      {/* shop by category */}
      <section className="ul-section-spacing" id="categories">
        <div className="ul-container">
          <div className="ul-section-heading align-items-center">
            <div className="left">
              <span className="ul-section-sub-title">Ready-To-Wear</span>
              <h2 className="ul-section-title">Shop By Category</h2>
            </div>
            <Link href={SHOP_HREF} className="ul-btn">
              <i className="flaticon-fast-forward-double-right-arrows-symbol" /> View All Products
            </Link>
          </div>

          <CategoryTiles />
        </div>
      </section>

      {/* how it works: dark band, same as the Originals home */}
      <section className="ul-events ul-section-spacing">
        <div className="ul-container">
          <div className="ul-section-heading align-items-center">
            <div className="left">
              <span className="ul-section-sub-title">How It Works</span>
              <h2 className="ul-section-title text-white">From Cart To Your Door</h2>
            </div>
            <Link href={CONTACT_HREF_ESS} className="ul-btn">
              <i className="flaticon-fast-forward-double-right-arrows-symbol" /> Ask A Question
            </Link>
          </div>

          <div className={O.process}>
            {STEPS.map((s, i) => (
              <div className={O.processStep} key={s.title}>
                <span className={O.processNum}>0{i + 1}</span>
                <h3 className={O.processTitle}>{s.title}</h3>
                <p className={O.processText}>{s.text}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="ul-events-vectors">
          <img src="/assets/img/events-vector-2.svg" alt="" className="vector-2" />
        </div>
      </section>

      {/* new arrivals */}
      <section className="ul-section-spacing">
        <div className="ul-container">
          <div className="ul-section-heading align-items-center">
            <div className="left">
              <span className="ul-section-sub-title">Just Landed</span>
              <h2 className="ul-section-title">New Arrivals</h2>
            </div>
            <Link href={shopHref({ sort: "new" })} className="ul-btn">
              <i className="flaticon-fast-forward-double-right-arrows-symbol" /> View All New
            </Link>
          </div>

          <NewArrivals />
        </div>
      </section>

      {/* best sellers */}
      <section className="ul-section-spacing pt-0">
        <div className="ul-container">
          <div className="ul-section-heading align-items-center">
            <div className="left">
              <span className="ul-section-sub-title">Featured</span>
              <h2 className="ul-section-title">Customer Favourites</h2>
            </div>
            <Link href={SHOP_HREF} className="ul-btn">
              <i className="flaticon-fast-forward-double-right-arrows-symbol" /> Shop Everything
            </Link>
          </div>

          <BestSellers />
        </div>
      </section>
    </main>
  );
}
