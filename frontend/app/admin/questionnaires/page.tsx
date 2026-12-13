import AdminShell from "@/components/admin/adminShell";
import SubmissionsTable from "@/components/admin/submissionsTable";

export default function AdminQuestionnairesPage() {
  return (
    <AdminShell>
      <SubmissionsTable
        formKey="questionnaire"
        title="Questionnaire Responses"
        emptyIcon="bi-clipboard-check"
        emptyTitle="No responses yet"
        emptyBody="Donors are invited by email a day after they give, and the form is also linked from the site footer."
      />
    </AdminShell>
  );
}
