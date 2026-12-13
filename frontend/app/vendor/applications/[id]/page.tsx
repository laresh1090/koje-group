import VendorGuard from "@/components/guest/vendorGuard";
import VendorApplicationDetail from "@/components/guest/vendorApplicationDetail";

export const metadata = { title: "Your Application | Koje Group" };

export default async function VendorApplicationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <>
      <VendorGuard>
        <VendorApplicationDetail id={Number(id)} />
      </VendorGuard>
    </>
  );
}
