import VendorGuard from "@/components/guest/vendorGuard";
import VendorApplicationsList from "@/components/guest/vendorApplicationsList";

export const metadata = {
  title: "Applications | Koje Group",
};

export default function VendorApplicationsPage() {
  return (
    <VendorGuard>
      <VendorApplicationsList />
    </VendorGuard>
  );
}
