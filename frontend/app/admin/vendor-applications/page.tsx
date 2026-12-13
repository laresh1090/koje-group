import AdminShell from "@/components/admin/adminShell";
import VendorApplicationsTable from "@/components/admin/vendorApplicationsTable";

export default function AdminVendorApplicationsPage() {
  return (
    <AdminShell>
      <h1 className="ul-admin-title">Vendor Applications</h1>
      <VendorApplicationsTable />
    </AdminShell>
  );
}
