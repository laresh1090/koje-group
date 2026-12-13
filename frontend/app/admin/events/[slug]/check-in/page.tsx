import AdminShell from "@/components/admin/adminShell";
import EventCheckIn from "@/components/admin/eventCheckIn";

export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  return (
    <AdminShell>
      <EventCheckIn eventSlug={slug} />
    </AdminShell>
  );
}
