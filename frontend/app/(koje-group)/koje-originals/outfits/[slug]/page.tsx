import type { Metadata } from "next";
import OutfitView from "@/components/guest/originals/outfitDetail";

type Props = { params: Promise<{ slug: string }> };

export const metadata: Metadata = {
  title: "Outfit | Koje Originals",
  description: "A bespoke Koje Originals outfit, made to your measurements in the fabric you choose.",
};

/**
 * The outfit is loaded in the browser from the API, like the rest of the site
 * (the frontend never fetches data through Laravel on the server).
 */
export default async function OutfitPage({ params }: Props) {
  const { slug } = await params;

  return (
    <main>
      {/* Keyed so moving between outfits remounts and reloads. */}
      <OutfitView key={slug} slug={slug} />
    </main>
  );
}
