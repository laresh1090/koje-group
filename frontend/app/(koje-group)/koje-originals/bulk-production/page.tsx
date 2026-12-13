import type { Metadata } from "next";
import Link from "@/components/layout/siteLink";
import CarouselSlider from "@/components/guest/carouselslider";
import BulkRequestModal from "@/components/guest/originals/bulkRequestModal";
import BulkTiles from "@/components/guest/originals/bulkTiles";
import { CrossLink, ProcessBand, WhyBlock } from "@/components/guest/originals/bulkSections";
import { FeaturedOutfits } from "@/components/guest/originals/originalsHomeSections";
import { UNIFORMS_HREF, collectionHref } from "@/data/originals";

export const metadata: Metadata = {
  title: "Bulk Order | Koje Originals",
  description:
    "Koje Originals produces your designs in bulk for retail, and matching outfits for weddings, aso-ebi and events. From 10 pieces, with a sample first.",
};

const carouselItems = {
  images: ["/images/ko.jpg", "/images/four.jpg", "/images/i/02.jpg", "/images/i/k009.jpg"],
  content1: "Koje Originals · Bulk Order",
  content2: "Your Designs, Made In Bulk",
  content3:
    "We produce outfits in bulk for fashion brands, boutiques and retailers, and matching outfits for weddings and events. From your design to finished pieces, with a sample to approve first.",
  btnText: "Start A Bulk Order",
};

/** Who we produce for. Each tile picks that type in the form below. */
const TILES = [
  {
    type: "brand",
    title: "Fashion Brands & Designers",
    text: "Your designs produced in bulk, from sample to finished stock.",
    image: "/images/ko.jpg",
  },
  {
    type: "retailer",
    title: "Boutiques & Retailers",
    text: "Stock for your shelves: ready-to-wear and Afrocentric pieces in a full size run.",
    image: "/images/four.jpg",
  },
  {
    type: "brand",
    title: "Ready-To-Wear Lines",
    text: "Launch or restock a collection with consistent sizing and finish.",
    image: "/images/i/k001.jpg",
  },
  {
    type: "event",
    title: "Weddings & Aso-ebi",
    text: "Matching outfits for the couple, the groomsmen, the bridesmaids and the families.",
    image: "/images/i/02.jpg",
  },
  {
    type: "event",
    title: "Group & Event Outfits",
    text: "Birthdays, reunions, launches and celebrations, in your colours.",
    image: "/images/i/k009.jpg",
  },
  {
    type: "corporate",
    title: "Corporate Gifts & Merch",
    text: "Branded native wear and outfits for your clients, events and team.",
    image: "/images/i/k004.jpg",
  },
];

const OFFER = [
  { icon: "bi-pencil-square", title: "From your design", text: "Send a sketch, photos or a tech pack. We turn it into a sample." },
  { icon: "bi-check2-circle", title: "Sample first", text: "Approve the fit, fabric and finish before the full run." },
  { icon: "bi-boxes", title: "Small or large runs", text: "From 10 pieces to full production, with consistent sizing." },
  { icon: "bi-arrow-repeat", title: "Repeat runs", text: "Restock the same piece again, made to the approved sample." },
];

const STEPS = [
  { title: "Share Your Designs", text: "Tell us what you need made, how many, and send your designs or references." },
  { title: "Get Your Quote", text: "We reply within 2 working days with prices, fabric options and timing." },
  { title: "Approve A Sample", text: "We make a sample so you can check the fit, fabric and finish." },
  { title: "We Produce & Deliver", text: "Once approved, we produce the full run and deliver it to you." },
];

export default async function BulkOrderPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { type, outfit } = await searchParams;
  const outfitSlug = typeof outfit === "string" ? outfit : undefined;

  return (
    <main>
      <CarouselSlider items={carouselItems} ctaHref="#request" imagePosition="center 20%" />

      {/* who we produce for */}
      <section className="ul-section-spacing">
        <div className="ul-container">
          <div className="ul-section-heading align-items-center">
            <div className="left">
              <span className="ul-section-sub-title">Bulk Order</span>
              <h2 className="ul-section-title">Who We Produce For</h2>
            </div>
            <a href="#request" className="ul-btn">
              <i className="flaticon-fast-forward-double-right-arrows-symbol" /> Request A Quote
            </a>
          </div>
          <BulkTiles tiles={TILES} />
        </div>
      </section>

      <WhyBlock
        sub="For Brands & Retailers"
        title="Your Production Partner, From Sample To Stock"
        text="Bring us your designs and we handle the making: sampling, cutting, sewing and finishing, with the care of a bespoke studio and the consistency a retail line needs."
        points={OFFER}
        photos={[
          { src: "/images/ke.jpeg", alt: "Koje Originals tailor at work" },
          { src: "/images/i/k001.jpg", alt: "A Koje Originals ready-to-wear piece" },
        ]}
        cta={{ type: "brand", label: "Start A Brand Request" }}
      />

      <ProcessBand title="From Design To Delivery" steps={STEPS} />

      {/* group orders from the collection */}
      <section className="ul-section-spacing">
        <div className="ul-container">
          <div className="ul-section-heading align-items-center">
            <div className="left">
              <span className="ul-section-sub-title">Group Orders</span>
              <h2 className="ul-section-title">Any Design, For Your Whole Group</h2>
              <p className="ul-section-descr mb-0">
                Love one of our designs? We can make it for your wedding party, family or team, in your colours. Open
                an outfit and choose &ldquo;Ordering for a group?&rdquo;.
              </p>
            </div>
            <Link href={collectionHref()} className="ul-btn">
              <i className="flaticon-fast-forward-double-right-arrows-symbol" /> View The Collection
            </Link>
          </div>
          <FeaturedOutfits />
        </div>
      </section>

      {/* the request form, in a pop-up opened by any "Request A Quote" button */}
      <BulkRequestModal
        key={outfitSlug ?? ""}
        kind="production"
        initialType={typeof type === "string" ? type : outfitSlug ? "event" : undefined}
        outfitSlug={outfitSlug}
      />

      <CrossLink
        sub="Uniforms"
        title="Need Uniforms Instead?"
        text="Uniforms cut to fit, built for everyday wear and finished with your logo. From 10 pieces, with a sample to approve first."
        href={UNIFORMS_HREF}
        label="See Uniforms"
        image="/images/unifrom1.jpg"
        chips={[
          { icon: "bi-mortarboard", label: "Schools" },
          { icon: "bi-briefcase", label: "Companies" },
          { icon: "bi-building", label: "Hotels" },
          { icon: "bi-hospital", label: "Hospitals" },
          { icon: "bi-people", label: "Churches" },
        ]}
      />
    </main>
  );
}
