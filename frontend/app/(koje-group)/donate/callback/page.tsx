import { Suspense } from "react";
import DonateCallback from "@/components/guest/donateCallback";

export const metadata = {
  title: "Donation | Koje Group",
  // Nothing here should ever appear in search results: the page only makes
  // sense with a payment reference attached to it.
  robots: { index: false, follow: false },
};

export default function DonateCallbackPage() {
  return (
    <main>
      {/* DonateCallback reads the payment reference with useSearchParams, which
          opts its subtree into client-side rendering — Suspense keeps the rest
          of the route static. */}
      <Suspense
        fallback={<p className="text-center ul-section-spacing">Checking your donation…</p>}
      >
        <DonateCallback />
      </Suspense>
    </main>
  );
}
