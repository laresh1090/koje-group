import { Suspense } from "react";
import BreadCrumbs from "@/components/guest/breadCrumbs";
import VendorGuard from "@/components/guest/vendorGuard";
import VendorPaymentCallback from "@/components/guest/vendorPaymentCallback";

export const metadata = { title: "Payment | Koje Group" };

/** Suspense is required: the component reads ?reference= from the URL. */
export default function VendorPaymentCallbackPage() {
  return (
    <main>
      <BreadCrumbs title="Payment" />
      <VendorGuard>
        <Suspense fallback={<div className="ul-container">Checking…</div>}>
          <VendorPaymentCallback />
        </Suspense>
      </VendorGuard>
    </main>
  );
}
