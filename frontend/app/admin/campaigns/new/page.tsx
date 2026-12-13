import AdminShell from "@/components/admin/adminShell";
import CampaignForm from "@/components/admin/campaignForm";

export default function NewCampaignPage() {
  return (
    <AdminShell>
      <div className="ul-admin-card">
        <div className="ul-admin-header">
          <h1>New Campaign</h1>
        </div>
        <CampaignForm />
      </div>
    </AdminShell>
  );
}
