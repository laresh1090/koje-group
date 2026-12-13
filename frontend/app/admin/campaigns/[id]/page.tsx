import AdminShell from "@/components/admin/adminShell";
import CampaignDetail from "@/components/admin/campaignDetail";

export default async function CampaignDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <AdminShell>
      <CampaignDetail id={Number(id)} />
    </AdminShell>
  );
}
