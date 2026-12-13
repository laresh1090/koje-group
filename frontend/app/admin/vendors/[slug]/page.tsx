import AdminShell from "@/components/admin/adminShell";
import VendorProfileDetail from "@/components/admin/vendorProfileDetail";

export default async function AdminVendorProfilePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  return (
    <AdminShell>
      <VendorProfileDetail slug={slug} />
    </AdminShell>
  );
}
