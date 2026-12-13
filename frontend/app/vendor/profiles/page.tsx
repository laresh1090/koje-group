import VendorGuard from "@/components/guest/vendorGuard";
import VendorProfilesList from "@/components/guest/vendorProfilesList";

export const metadata = {
  title: "My Businesses | Koje Group",
};

export default function VendorProfilesPage() {
  return (
    <VendorGuard>
      <VendorProfilesList />
    </VendorGuard>
  );
}
