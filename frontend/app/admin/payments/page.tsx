import AdminShell from "@/components/admin/adminShell";
import PaymentsTable from "@/components/admin/paymentsTable";

export default function AdminPaymentsPage() {
  return (
    <AdminShell>
      <h1 className="ul-admin-title">Payments</h1>
      {/* Deliberately separate from Donations: those are self-reported pledges,
          these are gateway-verified payments. */}
      <PaymentsTable />
    </AdminShell>
  );
}
