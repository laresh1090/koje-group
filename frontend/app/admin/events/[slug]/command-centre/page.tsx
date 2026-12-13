import AdminShell from "@/components/admin/adminShell";
import EventCommandCentre from "@/components/admin/eventCommandCentre";

export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  return (
    <AdminShell>
      <EventCommandCentre eventSlug={slug} />
    </AdminShell>
  );
}
