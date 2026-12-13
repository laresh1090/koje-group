import type { Metadata } from "next";
import BreadCrumbs from "@/components/guest/breadCrumbs";
import CheckoutView from "@/components/guest/essentials/checkoutView";

export const metadata: Metadata = { title: "Checkout | Koje Essentials" };

export default function CheckoutPage() {
  return (
    <main>
      <BreadCrumbs title="Checkout" />
      <section className="ul-section-spacing">
        <div className="ul-container">
          <CheckoutView />
        </div>
      </section>
    </main>
  );
}
