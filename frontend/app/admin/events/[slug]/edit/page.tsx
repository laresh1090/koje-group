import AdminShell from "@/components/admin/adminShell";
import EditEventLoader from "@/components/admin/editEventLoader";
import EventScheduleEditor from "@/components/admin/eventScheduleEditor";

export default async function EditEventPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  return (
    <AdminShell>
      <div className="ul-admin-card">
        <div className="ul-admin-header">
          <h1>Edit Event</h1>
        </div>
        <EditEventLoader slug={slug} />
      </div>

      <EventScheduleEditor slug={slug} />
    </AdminShell>
  );
}
