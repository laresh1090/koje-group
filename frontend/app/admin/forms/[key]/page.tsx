import AdminShell from "@/components/admin/adminShell";
import FormBuilder from "@/components/admin/formBuilder";

export default async function AdminFormBuilderPage({
  params,
}: {
  params: Promise<{ key: string }>;
}) {
  const { key } = await params;

  return (
    <AdminShell>
      <FormBuilder formKey={key} />
    </AdminShell>
  );
}
