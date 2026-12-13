import { Suspense } from "react";
import FormWizardPage from "@/components/guest/formWizardPage";

export const metadata = {
  title: "Volunteer | Koje Group",
  description: "Offer your time and skills to the Koje Group community.",
};

export default function VolunteerPage() {
  return (
    <main>
      {/* No breadcrumb hero — see the questionnaire page. Header and footer
          still wrap this, from the (guest) layout. */}
      <section className="ul-wz-page">
        <div className="ul-container">
          {/* Heading, intro and questions all come from the form definition.
              Suspense is required because this reads ?event= from the URL to
              preselect the event someone arrived from. */}
          <Suspense fallback={<div className="ul-wizard-state">Loading…</div>}>
            <FormWizardPage formKey="volunteer" />
          </Suspense>
        </div>
      </section>
    </main>
  );
}
