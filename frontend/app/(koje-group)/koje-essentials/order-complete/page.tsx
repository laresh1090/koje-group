import type { Metadata } from "next";
import OrderCompleteView from "@/components/guest/essentials/orderCompleteView";

export const metadata: Metadata = { title: "Order Complete | Koje Essentials" };

type Props = { searchParams: Promise<{ [key: string]: string | string[] | undefined }> };
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/**
 * Paystack returns here with ?reference=… (and ?trxref=…, the same value).
 * The order shown is the one the server verified, never the address bar's.
 */
export default async function OrderCompletePage({ searchParams }: Props) {
  const q = await searchParams;
  const reference = one(q.reference) ?? one(q.trxref);

  return (
    <main>
      <section className="ul-section-spacing">
        <div className="ul-container">
          <OrderCompleteView key={reference} reference={reference} />
        </div>
      </section>
    </main>
  );
}
