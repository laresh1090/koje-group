import { Suspense } from "react";
import FormWizardPage from "@/components/guest/formWizardPage";

export const metadata = {
  title: "Donor Questionnaire | Koje Group",
  description:
    "Tell us a little about yourself so we can keep you informed about the impact of your support.",
};

export default function QuestionnairePage() {
  return (
    <main>
      {/* No breadcrumb hero: the wizard's own panel already names the form and
          sets the tone, and a banner above it only pushed the first question
          below the fold. The site header and footer still wrap this page. */}
      <section className="ul-wz-page">
        <div className="ul-container">
          {/* The heading, intro and every question come from the form
              definition, so the admin can reword them without a deploy.

              Suspense is required: FormWizardPage reads ?donation= through
              useSearchParams, which needs a boundary during prerender. */}
          <Suspense fallback={<div className="ul-wizard-state">Loading…</div>}>
            <FormWizardPage formKey="questionnaire" />
          </Suspense>
        </div>
      </section>
    </main>
  );
}
