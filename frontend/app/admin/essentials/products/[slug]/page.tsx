import AdminShell from "@/components/admin/adminShell";
import ProductEditor from "@/components/admin/essentials/productEditor";

export default async function AdminEssentialsEditProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  return (
    <AdminShell>
      <ProductEditor key={slug} slug={slug} />
    </AdminShell>
  );
}
