import AdminShell from "@/components/admin/adminShell";
import SubmissionsTable from "@/components/admin/submissionsTable";

export default function AdminFeedbackPage() {
  return (
    <AdminShell>
      {/* No status column: feedback is read, not triaged — there is nothing to
          accept or decline. */}
      <SubmissionsTable
        formKey="feedback"
        title="Event Feedback"
        emptyIcon="bi-chat-square-heart"
        emptyTitle="No feedback yet"
        emptyBody="Responses appear here once people fill in the feedback form on an event page. Switch feedback on for an event in the event editor."
      />
    </AdminShell>
  );
}
