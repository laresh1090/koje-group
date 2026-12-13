import AdminShell from "@/components/admin/adminShell";
import VendorStatsPanel from "@/components/admin/vendorStats";

export default function AdminVendorStatsPage() {
  return (
    <AdminShell>
      <h1 className="ul-admin-title">Vendor statistics</h1>
      <p className="text-muted">
        The numbers behind a sponsorship conversation — every figure is a query
        over what the platform already records.
      </p>
      <VendorStatsPanel />
    </AdminShell>
  );
}
