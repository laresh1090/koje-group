import { redirect } from "next/navigation";

/**
 * Vendor sign-up now happens in a modal on the event page. This URL is kept
 * for links already sent out, and opens that modal.
 */
export default async function VendorRegisterPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  redirect(`/events/${slug}?vendor=1`);
}
