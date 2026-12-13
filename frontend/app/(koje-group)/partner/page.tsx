import { Suspense } from "react";
import FormWizardPage from "@/components/guest/formWizardPage";

export const metadata = {
  title: "Partner With Us | Koje Group",
  description:
    "Host an edition, sponsor a cohort, or take on an intern — tell us how you would like to work with Koje Group.",
};

export default function PartnerPage() {
  return (
    <main>
      {/* No breadcrumb hero — same reasoning as the volunteer and questionnaire
          pages: the wizard's own panel names the form, and a banner above it
          only pushes the first question below the fold. Header and footer come
          from the root layout. */}
      <section className="ul-wz-page">
        <div className="ul-container">
          {/* Heading, intro and every question come from the `partner` form
              definition, so the admin can reword them without a deploy.

              Suspense is required: FormWizardPage reads ?event= through
              useSearchParams, which needs a boundary during prerender. */}
          <Suspense fallback={<div className="ul-wizard-state">Loading…</div>}>
            <FormWizardPage formKey="partner" />
          </Suspense>
        </div>
      </section>
    </main>
  );
}
