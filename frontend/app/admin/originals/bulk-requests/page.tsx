import AdminShell from "@/components/admin/adminShell";
import BulkRequestsTable from "@/components/admin/originals/bulkRequestsTable";

export default function AdminOriginalsBulkRequestsPage() {
  return (
    <AdminShell>
      <BulkRequestsTable />
    </AdminShell>
  );
}
