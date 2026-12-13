import { Suspense } from "react";
import BreadCrumbs from "@/components/guest/breadCrumbs";
import ClaimAccountForm from "@/components/guest/claimAccountForm";

export const metadata = {
  title: "Create Your Account | Koje Group",
  description: "Set up your Koje Group supporter account.",
};

export default function ClaimAccountPage() {
  return (
    <main>
      <BreadCrumbs title="Create Your Account" />

      <section className="ul-section-spacing">
        <div className="ul-container">
          <div className="ul-section-heading text-center justify-content-center">
            <div>
              <span className="ul-section-sub-title">Welcome</span>
              <h2 className="ul-section-title">Set up your account</h2>
              <p
                className="ul-section-descr"
                style={{ maxWidth: 620, margin: "0 auto" }}
              >
                Everything you&apos;ve already done with us will be waiting once
                you&apos;re in.
              </p>
            </div>
          </div>

          <div className="ul-sform-wrapper" style={{ maxWidth: 560 }}>
            {/* Reads the signed query string via useSearchParams. */}
            <Suspense fallback={<p className="text-center">Loading…</p>}>
              <ClaimAccountForm />
            </Suspense>
          </div>
        </div>
      </section>
    </main>
  );
}
