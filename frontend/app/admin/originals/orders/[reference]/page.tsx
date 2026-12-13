import AdminShell from "@/components/admin/adminShell";
import OrderDetail from "@/components/admin/originals/orderDetail";

export default async function AdminOriginalsOrderPage({ params }: { params: Promise<{ reference: string }> }) {
  const { reference } = await params;

  return (
    <AdminShell>
      <OrderDetail key={reference} reference={reference} />
    </AdminShell>
  );
}
