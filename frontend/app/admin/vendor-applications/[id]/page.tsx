import AdminShell from "@/components/admin/adminShell";
import VendorApplicationDetailAdmin from "@/components/admin/vendorApplicationDetailAdmin";

export default async function AdminVendorApplicationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <AdminShell>
      <VendorApplicationDetailAdmin id={Number(id)} />
    </AdminShell>
  );
}
