import AdminShell from "@/components/admin/adminShell";
import CategoriesManager from "@/components/admin/essentials/categoriesManager";

export default function AdminEssentialsCategoriesPage() {
  return (
    <AdminShell>
      <CategoriesManager />
    </AdminShell>
  );
}
