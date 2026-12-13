import type { Metadata } from "next";
import { ProductPageView } from "@/components/guest/essentials/productDetail";

type Props = { params: Promise<{ slug: string }> };

export const metadata: Metadata = {
  title: "Product | Koje Essentials",
  description: "Koje Essentials ready-to-wear for men and women.",
};

/**
 * The product is loaded in the browser from the API, like the rest of the site
 * (the frontend never fetches data through Laravel on the server).
 */
export default async function ProductPage({ params }: Props) {
  const { slug } = await params;

  return (
    <main>
      {/* Keyed so moving between products resets size and photo. */}
      <ProductPageView key={slug} slug={slug} />
    </main>
  );
}
