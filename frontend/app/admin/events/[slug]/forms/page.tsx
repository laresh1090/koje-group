import AdminShell from "@/components/admin/adminShell";
import EventFormsManager from "@/components/admin/eventFormsManager";

export default async function EventFormsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  return (
    <AdminShell>
      <EventFormsManager slug={slug} />
    </AdminShell>
  );
}
