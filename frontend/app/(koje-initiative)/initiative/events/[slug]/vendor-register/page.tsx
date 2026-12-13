import { redirect } from "next/navigation";

/* Vendor sign-up is a modal on the event page — see the Koje Group version. */
export default async function VendorRegisterPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  redirect(`/initiative/events/${slug}?vendor=1`);
}
