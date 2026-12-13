import AdminShell from "@/components/admin/adminShell";
import RegistrationsTable from "@/components/admin/registrationsTable";

/* Every guest registration across all events, in one table (with CSV export). */
export default function AdminAllRegistrationsPage() {
  return (
    <AdminShell>
      <RegistrationsTable title="All Registrations" />
    </AdminShell>
  );
}
