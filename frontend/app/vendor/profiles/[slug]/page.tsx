import VendorGuard from "@/components/guest/vendorGuard";
import VendorProfileForm from "@/components/guest/vendorProfileForm";

export const metadata = { title: "Edit Business | Koje Group" };

/** params is a Promise in this Next version — see the event detail page. */
export default async function EditVendorProfilePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  return (
    <>
      <VendorGuard>
        <VendorProfileForm slug={slug} />
      </VendorGuard>
    </>
  );
}
