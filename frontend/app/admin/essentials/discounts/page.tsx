import AdminShell from "@/components/admin/adminShell";
import DiscountsManager from "@/components/admin/essentials/discountsManager";

export default function AdminEssentialsDiscountsPage() {
  return (
    <AdminShell>
      <DiscountsManager />
    </AdminShell>
  );
}
