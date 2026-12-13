import AdminShell from "@/components/admin/adminShell";
import EventRegistrants from "@/components/admin/eventRegistrants";

export default async function EventRegistrationsPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { slug } = await params;
  const { tab } = await searchParams;

  return (
    <AdminShell>
      <EventRegistrants slug={slug} initialTab={tab === "vendors" ? "vendors" : "guests"} />
    </AdminShell>
  );
}
