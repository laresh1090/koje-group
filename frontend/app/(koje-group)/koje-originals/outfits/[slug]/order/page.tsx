import type { Metadata } from "next";
import OrderForm from "@/components/guest/originals/orderForm";

export const metadata: Metadata = {
  title: "Order Your Outfit | Koje Originals",
  description: "Order a Koje Originals outfit made to your measurements.",
};

/**
 * The order form for ONE outfit. Ordering always starts from an outfit, so the
 * outfit is part of the address and there is no picker on the form.
 */
export default async function OutfitOrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { slug } = await params;
  const { fabric } = await searchParams;
  const fabricId = typeof fabric === "string" && /^\d+$/.test(fabric) ? Number(fabric) : undefined;

  return (
    <main>
      {/* Same page shell as the volunteer and partner forms: no breadcrumb hero. */}
      <section className="ul-wz-page">
        <div className="ul-container">
          <OrderForm key={`${slug}-${fabricId ?? ""}`} slug={slug} initialFabric={fabricId} />
        </div>
      </section>
    </main>
  );
}
