import AdminShell from "@/components/admin/adminShell";
import VendorProfilesTable from "@/components/admin/vendorProfilesTable";

export default function AdminVendorsPage() {
  return (
    <AdminShell>
      <h1 className="ul-admin-title">Vendors</h1>
      <VendorProfilesTable />
    </AdminShell>
  );
}
