import AdminShell from "@/components/admin/adminShell";
import SubmissionsTable from "@/components/admin/submissionsTable";

export default function AdminVolunteersPage() {
  return (
    <AdminShell>
      {/* Volunteers are triaged, so this one gets the status column and the
          accept/decline controls in the detail drawer. */}
      <SubmissionsTable
        formKey="volunteer"
        title="Volunteer Applications"
        showStatus
        emptyIcon="bi-person-raised-hand"
        emptyTitle="No volunteer applications yet"
        emptyBody="Applications appear here once people apply, either from an event page or the general volunteer form."
      />
    </AdminShell>
  );
}
