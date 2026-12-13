import AdminShell from "@/components/admin/adminShell";
import EventForm from "@/components/admin/eventForm";

export default function NewEventPage() {
  return (
    <AdminShell>
      <div className="ul-admin-card">
        <div className="ul-admin-header">
          <h1>Create Event</h1>
        </div>
        <EventForm />
      </div>
    </AdminShell>
  );
}
