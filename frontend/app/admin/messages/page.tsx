import AdminShell from "@/components/admin/adminShell";
import ContactMessagesTable from "@/components/admin/contactMessagesTable";

export default function AdminMessagesPage() {
  return (
    <AdminShell>
      <ContactMessagesTable />
    </AdminShell>
  );
}
