import { redirect } from "next/navigation";

/* Vendors are managed on the event's registrants page, under the Vendors tab. */
export default async function PopupVendorsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  redirect(`/admin/events/${slug}/registrations?tab=vendors`);
}
