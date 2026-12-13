import AdminShell from "@/components/admin/adminShell";
import EssentialsOrdersTable from "@/components/admin/essentials/ordersTable";

type Props = { searchParams: Promise<{ [key: string]: string | string[] | undefined }> };
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** `?status=paid` and `?attention=1` open the list already filtered (dashboard links). */
export default async function AdminEssentialsOrdersPage({ searchParams }: Props) {
  const q = await searchParams;

  return (
    <AdminShell>
      <EssentialsOrdersTable initialStatus={one(q.status) ?? ""} initialAttention={one(q.attention) === "1"} />
    </AdminShell>
  );
}
