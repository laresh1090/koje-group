import AdminShell from "@/components/admin/adminShell";
import DeliveryManager from "@/components/admin/essentials/deliveryManager";

export default function AdminEssentialsDeliveryPage() {
  return (
    <AdminShell>
      <DeliveryManager />
    </AdminShell>
  );
}
