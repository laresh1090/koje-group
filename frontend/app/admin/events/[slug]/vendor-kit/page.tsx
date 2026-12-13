import AdminShell from "@/components/admin/adminShell";
import VendorKitEditor from "@/components/admin/vendorKitEditor";

export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  return (
    <AdminShell>
      <VendorKitEditor eventSlug={slug} />
    </AdminShell>
  );
}
