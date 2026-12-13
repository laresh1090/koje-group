import type { Metadata } from "next";
import CarouselSlider from "@/components/guest/carouselslider";
import BulkRequestModal from "@/components/guest/originals/bulkRequestModal";
import BulkTiles from "@/components/guest/originals/bulkTiles";
import { CrossLink, ProcessBand, WhyBlock } from "@/components/guest/originals/bulkSections";
import { PRODUCTION_HREF } from "@/data/originals";

export const metadata: Metadata = {
  title: "Uniforms | Koje Originals",
  description:
    "School, corporate, hospitality, healthcare and church uniforms made by Koje Originals. From 10 pieces, with a sample to approve first. Request a quote.",
};

const carouselItems = {
  images: ["/images/ke.jpeg", "/images/i/ko4.jpg", "/images/ko.jpg"],
  content1: "Koje Originals · Uniforms",
  content2: "Uniforms That Work As Hard As Your Team",
  content3:
    "Uniforms for schools, companies, hotels, hospitals and churches, cut to fit, built for everyday wear and finished with your logo. From 10 pieces, with a sample to approve first.",
  btnText: "Get A Uniform Quote",
};

/** Who we make uniforms for. Each tile picks that type in the form below. */
const TILES = [
  {
    type: "school",
    title: "School Uniforms",
    text: "Everyday uniforms, sportswear and graduation wear that lasts the term.",
    image: "/images/unifrom1.jpg",
  },
  {
    type: "corporate",
    title: "Corporate & Staff Wear",
    text: "Suits, shirts and native wear for every team, with your logo.",
    image: "/images/i/ko4.jpg",
  },
  {
    type: "hospitality",
    title: "Hotels & Restaurants",
    text: "Front desk, service and kitchen uniforms that look sharp all shift.",
    image: "/images/i/ko77.jpg",
  },
  {
    type: "healthcare",
    title: "Hospitals & Clinics",
    text: "Scrubs, lab coats and admin wear in easy-care fabrics.",
    image: "/images/ko.jpg",
  },
  {
    type: "religious",
    title: "Churches & Mosques",
    text: "Choir robes, ushers' and workers' uniforms for your members.",
    image: "/images/i/19.jpg",
  },
  {
    type: "other",
    title: "Security, Events & More",
    text: "Any team that needs to look the part. Tell us what you need.",
    image: "/images/ke.jpeg",
  },
];

const WHY = [
  { icon: "bi-shield-check", title: "Built for daily wear", text: "Fabrics and stitching chosen to survive washing, ironing and long days." },
  { icon: "bi-check2-circle", title: "A sample before production", text: "Check the fit, fabric and finish before we make the full order." },
  { icon: "bi-rulers", title: "Sizes made easy", text: "Send a size count or a staff list, or we come and measure everyone." },
  { icon: "bi-patch-check", title: "Your logo, your colours", text: "Embroidery or print, matched to your brand or school colours." },
];

const STEPS = [
  { title: "Tell Us What You Need", text: "The pieces, how many, your colours and your deadline." },
  { title: "Get Your Quote", text: "We reply within 2 working days with prices, fabric options and timing." },
  { title: "Approve A Sample", text: "We make a sample so you can check the fit, fabric and finish." },
  { title: "We Make & Deliver", text: "Once approved, we produce the full order and deliver it to you." },
];

export default async function UniformsPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { type } = await searchParams;

  return (
    <main>
      <CarouselSlider items={carouselItems} ctaHref="#request" imagePosition="center 20%" />

      {/* who we make uniforms for */}
      <section className="ul-section-spacing">
        <div className="ul-container">
          <div className="ul-section-heading align-items-center">
            <div className="left">
              <span className="ul-section-sub-title">Uniforms</span>
              <h2 className="ul-section-title">Made For Every Team</h2>
            </div>
            <a href="#request" className="ul-btn">
              <i className="flaticon-fast-forward-double-right-arrows-symbol" /> Request A Quote
            </a>
          </div>
          <BulkTiles tiles={TILES} />
        </div>
      </section>

      <WhyBlock
        sub="Why Koje Originals"
        title="Uniforms With A Tailor's Finish"
        text="Every uniform is cut and finished by the same team that makes our bespoke outfits, so the hundredth piece fits as well as the first."
        points={WHY}
        photos={[
          { src: "/images/ke.jpeg", alt: "Koje Originals tailor at work" },
          { src: "/images/unifrom1.jpg", alt: "A school uniform" },
        ]}
      />

      <ProcessBand title="From Request To Delivery" steps={STEPS} />

      {/* the request form, in a pop-up opened by any "Request A Quote" button */}
      <BulkRequestModal kind="uniforms" initialType={typeof type === "string" ? type : undefined} />

      <CrossLink
        sub="Bulk Order"
        title="A Brand, Retailer Or Group?"
        text="We also make your own designs in bulk for retail, and matching outfits for weddings and events."
        href={PRODUCTION_HREF}
        label="See Bulk Order"
        image="/images/i/02.jpg"
        chips={[
          { icon: "bi-shop", label: "Fashion brands" },
          { icon: "bi-bag", label: "Boutiques" },
          { icon: "bi-heart", label: "Weddings & aso-ebi" },
          { icon: "bi-balloon", label: "Group events" },
        ]}
      />
    </main>
  );
}
