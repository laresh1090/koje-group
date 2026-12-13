import AdminShell from "@/components/admin/adminShell";
import BulkRequestDetail from "@/components/admin/originals/bulkRequestDetail";

export default async function AdminOriginalsBulkRequestPage({ params }: { params: Promise<{ reference: string }> }) {
  const { reference } = await params;

  return (
    <AdminShell>
      <BulkRequestDetail key={reference} reference={reference} />
    </AdminShell>
  );
}
