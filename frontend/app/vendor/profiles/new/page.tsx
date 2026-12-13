import VendorGuard from "@/components/guest/vendorGuard";
import VendorProfileForm from "@/components/guest/vendorProfileForm";

export const metadata = { title: "Add a Business | Koje Group" };

export default function NewVendorProfilePage() {
  return (
    <>
      <VendorGuard>
        <VendorProfileForm />
      </VendorGuard>
    </>
  );
}
