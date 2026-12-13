import type { Metadata } from "next";
import BreadCrumbs from "@/components/guest/breadCrumbs";
import ShopListing from "@/components/guest/essentials/shopListing";
import { genderLabel, type Gender } from "@/data/essentials";

export const metadata: Metadata = {
  title: "Shop | Koje Essentials",
  description: "Shop Koje Essentials ready-to-wear for men and women: kaftans, shirts, dresses and two-piece sets.",
};

type Props = { searchParams: Promise<{ [key: string]: string | string[] | undefined }> };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function ShopPage({ searchParams }: Props) {
  const q = await searchParams;
  const g = one(q.gender);
  const gender: Gender | undefined = g === "men" || g === "women" ? g : undefined;
  const c = one(q.category);
  // Categories are managed in admin; an unknown one just shows no results.
  const category = c && gender ? c.slice(0, 120) : undefined;
  const sort = one(q.sort);

  const title = category ? `${genderLabel[gender!]}'s ${category}` : gender ? `Shop ${genderLabel[gender]}` : "Shop All";

  return (
    <main>
      <BreadCrumbs title={title} />
      <section className="ul-section-spacing">
        <div className="ul-container">
          {/* Keyed so a menu link (Men → Women) restarts the filters. */}
          <ShopListing key={`${gender}-${category}-${sort}`} initial={{ gender, category, sort }} />
        </div>
      </section>
    </main>
  );
}
