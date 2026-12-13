import VendorGuard from "@/components/guest/vendorGuard";
import VendorDashboard from "@/components/guest/vendorDashboard";

export const metadata = {
  title: "Vendor Dashboard | Koje Group",
};

/**
 * Authenticated, so every vendor page is a client component beneath this — auth
 * lives in localStorage. The guard is a UX redirect; ownership
 * is enforced by the API.
 */
export default function VendorDashboardPage() {
  return (
    <>
      <VendorGuard>
        <VendorDashboard />
      </VendorGuard>
    </>
  );
}
