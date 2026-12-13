import { Suspense } from "react";
import BreadCrumbs from "@/components/guest/breadCrumbs";
import VendorGuard from "@/components/guest/vendorGuard";
import VendorPaymentSandbox from "@/components/guest/vendorPaymentSandbox";

export const metadata = { title: "Test Checkout | Koje Group" };

/**
 * Only reachable while the backend has no payment provider configured — see the
 * component. Once Paystack credentials exist, nothing links here.
 */
export default function VendorPaymentSandboxPage() {
  return (
    <main>
      <BreadCrumbs title="Test Checkout" />
      <VendorGuard>
        <Suspense fallback={<div className="ul-container">Loading…</div>}>
          <VendorPaymentSandbox />
        </Suspense>
      </VendorGuard>
    </main>
  );
}
