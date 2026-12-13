import AdminShell from "@/components/admin/adminShell";
import StallTypesEditor from "@/components/admin/stallTypesEditor";

export default async function AdminStallTypesPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  return (
    <AdminShell>
      <StallTypesEditor eventSlug={slug} />
    </AdminShell>
  );
}
