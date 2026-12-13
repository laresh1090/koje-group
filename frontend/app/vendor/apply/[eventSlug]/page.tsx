import BreadCrumbs from "@/components/guest/breadCrumbs";
import VendorGuard from "@/components/guest/vendorGuard";
import VendorApply from "@/components/guest/vendorApply";

export const metadata = { title: "Apply as a Vendor | Koje Group" };

export default async function VendorApplyPage({
  params,
}: {
  params: Promise<{ eventSlug: string }>;
}) {
  const { eventSlug } = await params;

  return (
    <main>
      <BreadCrumbs title="Apply as a Vendor" />
      <VendorGuard>
        <VendorApply eventSlug={eventSlug} />
      </VendorGuard>
    </main>
  );
}
