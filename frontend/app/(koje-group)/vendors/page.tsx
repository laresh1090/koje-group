import { Suspense } from "react";
import BreadCrumbs from "@/components/guest/breadCrumbs";
import VendorLanding from "@/components/guest/vendorLanding";
import VendorLandingEvent from "@/components/guest/vendorLandingEvent";

export const metadata = {
  title: "Become a Vendor | Koje Group",
  description:
    "Trade at the Koje Pop-Up Market. Premium venues, a curated audience, and a platform built to grow your brand.",
};

/**
 * The public "become a vendor" page.
 *
 * Content ported from new/vendors.html. The live edition is resolved client
 * side so the page stays static and cacheable — see vendorLandingEvent.
 */
export default function VendorsPage() {
  return (
    <main>
      <BreadCrumbs title="Become a Vendor" />

      <Suspense fallback={<VendorLanding />}>
        <VendorLandingEvent />
      </Suspense>
    </main>
  );
}
