import { redirect } from "next/navigation";
import { collectionHref, orderHref } from "@/data/originals";

/**
 * The old, outfit-less order address. Orders now always start from an outfit
 * (/koje-originals/outfits/<slug>/order), so a link that names one goes
 * there, and anything else goes to the collection to pick one.
 */
export default async function LegacyOrderPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { outfit, fabric } = await searchParams;

  if (typeof outfit === "string" && outfit) {
    const fabricId = typeof fabric === "string" && /^\d+$/.test(fabric) ? Number(fabric) : undefined;
    redirect(orderHref(outfit, fabricId));
  }

  redirect(collectionHref());
}
