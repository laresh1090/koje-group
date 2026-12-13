import AdminShell from "@/components/admin/adminShell";
import OrdersTable from "@/components/admin/originals/ordersTable";

export default function AdminOriginalsOrdersPage() {
  return (
    <AdminShell>
      <OrdersTable />
    </AdminShell>
  );
}
