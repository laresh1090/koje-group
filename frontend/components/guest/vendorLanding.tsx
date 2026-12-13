"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { vendorInfo, type VendorInfo } from "@/utils/api";
import { formatFee } from "@/utils/vendorStatus";
import VendorProgressTracker from "./vendorProgressTracker";

/**
 * The public "become a vendor" page.
 *
 * Ported from new/vendors.html — the benefits, categories, process strip, FAQ
 * and CTA are that page's own content and wording, not new copy. What is new is
 * that the stall tiers and the application window come from the API, so the page
 * tells the truth about the current edition rather than a hardcoded one.
 */

const BENEFITS = [
  {
    icon: "flaticon-pin",
    title: "Premium Venue Exposure",
    body: "Showcase your brand at Marriott-level venues that elevate your products and create an unforgettable shopping experience for attendees.",
  },
  {
    icon: "flaticon-account",
    title: "Curated Audience",
    body: "Quality over quantity — we attract intentional shoppers who value creativity and are ready to invest in unique, high-quality products.",
  },
  {
    icon: "flaticon-star",
    title: "Professional Production",
    body: "World-class event setup and management so you can focus entirely on what matters most — selling and connecting with your customers.",
  },
  {
    icon: "flaticon-linkedin-big-logo",
    title: "Community & Networking",
    body: "Connect with fellow creatives and industry contacts. Build relationships that extend far beyond market day and fuel long-term collaboration.",
  },
  {
    icon: "flaticon-comment",
    title: "Marketing Support",
    body: "Professional photography and social media coverage of your brand during the event — content you can leverage to grow your audience online.",
  },
  {
    icon: "flaticon-up-right-arrow",
    title: "Growth Opportunities",
    body: "Build a loyal customer base across multiple editions. Many of our vendors report consistent growth with each successive Koje market.",
  },
];

const CATEGORIES = [
  "Fashion & Accessories",
  "Beauty & Skincare",
  "Food & Beverages",
  "Art & Photography",
  "Home & Lifestyle",
  "Tech & Gadgets",
];

const FAQS = [
  {
    q: "Who can apply to be a vendor?",
    a: "Any creative business with products or services that fit our categories. We welcome both established brands and newer businesses — what matters is the quality and originality of what you make.",
  },
  {
    q: "How much does a stall cost?",
    a: "It depends on the stall type and the edition. Current prices are listed above; you will be quoted your exact fee when your application is accepted, and that quoted price does not change afterwards.",
  },
  {
    q: "When do I pay?",
    a: "Only after you have been accepted. You will be given a payment deadline in your acceptance email — the stall is held for you until then.",
  },
  {
    q: "What happens if I am not selected?",
    a: "We will tell you either way. You may be placed on a waitlist, in which case we will contact you if a place opens. Your profile stays with us, so applying to the next edition takes a couple of minutes.",
  },
  {
    q: "Can I apply with more than one business?",
    a: "Yes. Each business needs its own profile and applies separately, because each takes its own stall and pays its own fee.",
  },
];

export default function VendorLanding({ eventSlug }: { eventSlug?: string }) {
  const [info, setInfo] = useState<VendorInfo | null>(null);
  const [loading, setLoading] = useState(Boolean(eventSlug));
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  useEffect(() => {
    if (!eventSlug) return;

    let cancelled = false;

    vendorInfo(eventSlug)
      .then((res) => {
        if (!cancelled) setInfo(res.data);
      })
      // A missing or unpublished event simply means no live edition to show;
      // the rest of the page is evergreen and still worth reading.
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [eventSlug]);

  const open = info?.accepts_applications ?? false;

  return (
    <>
      {/* WHY BECOME A KOJE VENDOR */}
      <section className="ul-section-spacing overflow-hidden">
        <div className="ul-container">
          <div className="ul-section-heading text-center justify-content-center wow animate__fadeInUp">
            <div>
              <span className="ul-section-sub-title">Why Join Koje</span>
              <h2 className="ul-section-title">Why Become a Koje Vendor</h2>
              <p className="ul-section-descr">
                Joining the Koje Pop-Up Market means more than a booth — it means
                access to a premium ecosystem built to grow your brand.
              </p>
            </div>
          </div>

          <div className="row row-cols-lg-3 row-cols-md-2 row-cols-1 gy-4 ul-bs-row wow animate__fadeInUp">
            {BENEFITS.map((b) => (
              <div className="col" key={b.title}>
                <div className="ul-service">
                  <div className="ul-service-txt">
                    <div className="ul-feature-icon">
                      <i className={`${b.icon} ul-brand-icon`} />
                    </div>
                    <h3 className="ul-service-title">{b.title}</h3>
                    <p className="ul-service-descr">{b.body}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* VENDOR CATEGORIES */}
      <section className="ul-features ul-section-spacing">
        <div className="ul-container">
          <div className="ul-section-heading text-center justify-content-center wow animate__fadeInUp">
            <div>
              <span className="ul-section-sub-title">What We Showcase</span>
              <h2 className="ul-section-title">Vendor Categories</h2>
              <p className="ul-section-descr">
                We welcome a diverse range of creative businesses. Explore the
                categories we feature at the Koje Pop-Up Market.
              </p>
            </div>
          </div>

          <div className="row row-cols-lg-3 row-cols-md-2 row-cols-1 gy-4 ul-bs-row wow animate__fadeInUp">
            {CATEGORIES.map((c) => (
              <div className="col" key={c}>
                <div className="ul-vendor-card text-center">
                  <h3 className="ul-service-title mb-0">{c}</h3>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* APPLICATION PROCESS — the same five steps a vendor later sees live on
          their dashboard, so the promise and the reality match. */}
      <section className="ul-section-spacing overflow-hidden">
        <div className="ul-container">
          <div className="ul-section-heading text-center justify-content-center wow animate__fadeInUp">
            <div>
              <span className="ul-section-sub-title">How It Works</span>
              <h2 className="ul-section-title">Application Process</h2>
              <p className="ul-section-descr">
                Our streamlined application process ensures a smooth experience
                from submission to market day.
              </p>
            </div>
          </div>

          <div className="wow animate__fadeInUp">
            <VendorProgressTracker />
          </div>
        </div>
      </section>

      {/* STALL TIERS — live, because fees vary per edition and per stall. */}
      {info && info.stall_types.length > 0 && (
        <section className="ul-section-spacing">
          <div className="ul-container">
            <div className="ul-section-heading text-center justify-content-center wow animate__fadeInUp">
              <div>
                <span className="ul-section-sub-title">Stalls</span>
                <h2 className="ul-section-title">{info.event.title}</h2>
                <p className="ul-section-descr">
                  Choose the stall that suits your setup. You will be quoted your
                  exact fee when your application is accepted.
                </p>
              </div>
            </div>

            <div className="row row-cols-lg-3 row-cols-md-2 row-cols-1 gy-4 ul-bs-row wow animate__fadeInUp">
              {info.stall_types.map((tier) => (
                <div className="col" key={tier.id}>
                  <div
                    className={
                      "ul-vendor-card" + (tier.has_room ? " ul-vendor-card--accent" : "")
                    }
                  >
                    <h3 className="ul-service-title">{tier.name}</h3>
                    <div className="ul-vendor-fee">
                      {formatFee(tier.amount, tier.currency)}
                    </div>
                    {tier.description && (
                      <p className="ul-service-descr mt-2">{tier.description}</p>
                    )}
                    {!tier.has_room && (
                      <p className="ul-vendor-lock-reason mt-2">
                        Fully booked for this edition.
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* VENDOR FAQ */}
      <section className="ul-section-spacing">
        <div className="ul-container">
          <div className="ul-section-heading text-center justify-content-center wow animate__fadeInUp">
            <div>
              <span className="ul-section-sub-title">Questions</span>
              <h2 className="ul-section-title">Vendor FAQ</h2>
            </div>
          </div>

          <div className="row justify-content-center wow animate__fadeInUp">
            <div className="col-lg-8">
              <div className="ul-accordion">
                {FAQS.map((item, i) => (
                  <div
                    className={
                      "ul-single-accordion-item" + (openFaq === i ? " open" : "")
                    }
                    key={item.q}
                  >
                    {/* A button, not the template's div: the static markup was
                        unreachable by keyboard. */}
                    <button
                      type="button"
                      className="ul-single-accordion-item__header"
                      aria-expanded={openFaq === i}
                      onClick={() => setOpenFaq(openFaq === i ? null : i)}
                    >
                      <h3 className="ul-single-accordion-item__title">
                        {item.q}
                      </h3>
                      <span className="icon">
                        <i className="bi bi-chevron-right" />
                      </span>
                    </button>

                    <div className="ul-single-accordion-item__body">
                      <p>{item.a}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="ul-section-spacing">
        <div className="ul-container">
          <div className="ul-cta text-center">
            <h2 className="ul-cta-title">Ready to trade with us?</h2>

            {loading ? (
              <p className="ul-section-descr">Checking the current edition…</p>
            ) : open && eventSlug ? (
              <>
                <p className="ul-section-descr">
                  Applications are open
                  {info?.closes_at
                    ? ` until ${new Date(info.closes_at).toLocaleDateString(undefined, {
                        day: "numeric",
                        month: "long",
                        year: "numeric",
                      })}`
                    : ""}
                  .
                </p>
                <Link href={`/vendor/apply/${eventSlug}`} className="ul-btn">
                  Apply as a vendor
                </Link>
              </>
            ) : (
              <>
                <p className="ul-section-descr">
                  {info?.closed_reason === "not_open"
                    ? "Applications for the next edition have not opened yet."
                    : "Applications are closed at the moment."}{" "}
                  Create your vendor profile now and you will be ready the moment
                  they do.
                </p>
                <Link href="/vendor" className="ul-btn">
                  Create your vendor profile
                </Link>
              </>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
