import AdminShell from "@/components/admin/adminShell";
import CampaignsTable from "@/components/admin/campaignsTable";

export default function AdminCampaignsPage() {
  return (
    <AdminShell>
      <CampaignsTable />
    </AdminShell>
  );
}
