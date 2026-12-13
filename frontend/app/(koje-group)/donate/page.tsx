import DonateForm from "@/components/guest/donateForm";

export const metadata = {
  title: "Donate | Koje Group",
  description:
    "Support Koje Group directly — fund free training, free stalls for new makers, and the events that put them in front of buyers.",
};

/**
 * Giving to Koje Group itself.
 *
 * Donating used to be reachable only from an event page, which meant someone
 * who simply wanted to support the work had to pick an edition first. This page
 * takes the same pledge with no event attached.
 */
export default function DonatePage() {
  return (
    <main>
      {/* No breadcrumb hero — the same reasoning as the volunteer and
          questionnaire pages: the heading below already names the page, so a
          banner only repeated it. With nothing above it, a full section's top
          padding then left that heading floating mid-screen, which is what
          `.koje-donate-page` trims. */}
      <section className="ul-section-spacing koje-donate-page">
        <div className="ul-container">
          <div className="koje-donate-intro-block">
            <h1 className="ul-section-title">Give to Koje Group</h1>
            <p className="koje-measure">
              Your gift funds free training, free stalls, and the events that
              put makers in front of buyers.
            </p>
          </div>

          <div className="row ul-bs-row justify-content-center">
            <div className="col-lg-8">
              <DonateForm />
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
