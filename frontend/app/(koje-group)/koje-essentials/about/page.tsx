/* eslint-disable @next/next/no-img-element -- decorative theme vector */
import type { Metadata } from "next";
import Link from "@/components/layout/siteLink";
import BreadCrumbs from "@/components/guest/breadCrumbs";
import { AboutTexts, type AboutFeature } from "@/components/guest/aboutTexts";
import { SHOP_HREF, shopHref } from "@/data/essentials";
import O from "@/components/guest/originals/originals.module.css";

export const metadata: Metadata = {
  title: "About Us | Koje Essentials",
  description: "Koje Essentials is the ready-to-wear arm of Koje Group: contemporary Afrocentric pieces for men and women, ready to buy online.",
};

const icon = (d: React.ReactNode) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {d}
  </svg>
);

const features: AboutFeature[] = [
  { title: "Ready To Wear", text: "No waiting. Pick your size and it's yours.", icon: icon(<><path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z" /></>) },
  { title: "Men & Women", text: "Kaftans, shirts, dresses and sets.", icon: icon(<><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></>) },
  { title: "Easy To Buy", text: "Guest checkout. Card, transfer or USSD.", icon: icon(<><rect width="20" height="14" x="2" y="5" rx="2" /><path d="M2 10h20" /></>) },
  { title: "Delivered Or Collected", text: "To your door, or from a pickup point.", icon: icon(<><path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2" /><path d="M15 18H9" /><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.62l-3.48-4.35A1 1 0 0 0 17.52 8H14" /><circle cx="17" cy="18" r="2" /><circle cx="7" cy="18" r="2" /></>) },
];

const VALUES = [
  { title: "Rooted In Culture", text: "Prints, trims and cuts that carry African craft into everyday wear." },
  { title: "Made For Everyday", text: "Pieces you can wear to work, to church, to the owambe and to brunch." },
  { title: "Honest Pricing", text: "One clear price on every piece, with delivery shown before you pay." },
  { title: "Part Of Koje Group", text: "The same team behind Koje Originals' bespoke tailoring." },
];

export default function EssentialsAboutPage() {
  return (
    <main>
      <BreadCrumbs title="About Us" />

      <AboutTexts
        subTitle="About Koje Essentials"
        title="Everyday Afrocentric Style, Ready When You Are."
        titleAccent="Ready When You Are."
        paragraphs={[
          "Koje Essentials is the ready-to-wear arm of Koje Group. We design contemporary Afrocentric pieces for men and women and sell them straight to you online, in standard sizes, ready to wear the day they arrive.",
          "Want something cut to your exact measurements instead? Our sister brand, Koje Originals, makes bespoke outfits to order.",
        ]}
        features={features}
        image="/images/i/k010.jpg"
        image2="/images/i/23.jpg"
        imageAlt="Koje Essentials"
        stat={null}
        buttonText="Shop The Collection"
        buttonLink={SHOP_HREF}
      />

      {/* what we stand for: same dark band as the home page */}
      <section className="ul-events ul-section-spacing">
        <div className="ul-container">
          <div className="ul-section-heading align-items-center">
            <div className="left">
              <span className="ul-section-sub-title">What We Stand For</span>
              <h2 className="ul-section-title text-white">Style With Substance</h2>
            </div>
            <Link href={shopHref({ sort: "new" })} className="ul-btn">
              <i className="flaticon-fast-forward-double-right-arrows-symbol" /> See What&apos;s New
            </Link>
          </div>
          <div className={O.process}>
            {VALUES.map((v, i) => (
              <div className={O.processStep} key={v.title}>
                <span className={O.processNum}>0{i + 1}</span>
                <h3 className={O.processTitle}>{v.title}</h3>
                <p className={O.processText}>{v.text}</p>
              </div>
            ))}
          </div>
        </div>
        <div className="ul-events-vectors">
          <img src="/assets/img/events-vector-2.svg" alt="" className="vector-2" />
        </div>
      </section>
    </main>
  );
}
