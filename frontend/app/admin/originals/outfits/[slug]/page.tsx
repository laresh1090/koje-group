import AdminShell from "@/components/admin/adminShell";
import OutfitEditor from "@/components/admin/originals/outfitEditor";

export default async function AdminOriginalsEditOutfitPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  return (
    <AdminShell>
      <OutfitEditor key={slug} slug={slug} />
    </AdminShell>
  );
}
