import { cache, Suspense } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { API_URL, type EventItem } from "@/utils/api";
import VendorFeePayment from "@/components/guest/vendorFeePayment";

// Live data, so publishing or changing the event shows here immediately.
const getEvent = cache(async (slug: string): Promise<EventItem | null> => {
  const res = await fetch(`${API_URL}/events/${slug}`, {
    headers: { Accept: "application/json" },
    cache: "no-store",
  });
  if (!res.ok) return null;
  const json = (await res.json()) as { data: EventItem };
  return json.data;
});

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const event = await getEvent(slug);
  if (!event) return { title: "Event not found | Koje Group" };

  return {
    title: `Vendor Payment: ${event.title} | Koje Group`,
    description: `Selected vendors for ${event.title} pay their vendor fee here.`,
    // A payment page has no business in search results.
    robots: { index: false, follow: false },
  };
}

/**
 * The vendor fee page for one pop-up market — every pop-up gets its own.
 *
 * Who may pay, and how much, is decided by the backend against the CURRENT
 * selected-vendor list, so this page holds no list of its own. Paystack sends
 * the vendor back here with ?reference=, which the client component verifies.
 */
export default async function VendorPaymentPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const event = await getEvent(slug);

  if (!event || event.event_type !== "popup") notFound();

  return (
    <main>
      <section className="ul-wz-page">
        <div className="ul-container">
          <Suspense fallback={<div className="ul-wizard-state">Loading…</div>}>
            <VendorFeePayment slug={slug} title={event.title} />
          </Suspense>
        </div>
      </section>
    </main>
  );
}
