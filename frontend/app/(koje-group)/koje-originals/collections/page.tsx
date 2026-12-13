import type { Metadata } from "next";
import BreadCrumbs from "@/components/guest/breadCrumbs";
import CollectionGallery from "@/components/guest/originals/collectionGallery";

export const metadata: Metadata = {
  title: "Our Collection | Koje Originals",
  description: "Browse every Koje Originals design and order any piece made to your measurements.",
};

export default async function CollectionsPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { collection } = await searchParams;
  const initial = typeof collection === "string" ? collection : undefined;

  return (
    <main>
      <BreadCrumbs title="Our Collection" />

      <section className="ul-section-spacing">
        <div className="ul-container">
          <div className="ul-section-heading text-center justify-content-center">
            <div>
              <span className="ul-section-sub-title">Koje Originals</span>
              <h2 className="ul-section-title">Every Design, Made To Measure</h2>
              <p className="ul-section-descr">Each piece can be made in your choice of fabric, to your exact measurements.</p>
            </div>
          </div>
          {/* Keyed so a new ?collection= link re-applies the filter. */}
          <CollectionGallery key={initial ?? "all"} initialCollection={initial} />
        </div>
      </section>
    </main>
  );
}
