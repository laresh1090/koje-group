import AdminShell from "@/components/admin/adminShell";
import EssentialsOrderDetail from "@/components/admin/essentials/orderDetail";

export default async function AdminEssentialsOrderPage({ params }: { params: Promise<{ reference: string }> }) {
  const { reference } = await params;

  return (
    <AdminShell>
      <EssentialsOrderDetail key={reference} reference={reference} />
    </AdminShell>
  );
}
