import type { Metadata } from "next";
import BreadCrumbs from "@/components/guest/breadCrumbs";
import CartView from "@/components/guest/essentials/cartView";

export const metadata: Metadata = { title: "Your Cart | Koje Essentials" };

export default function CartPage() {
  return (
    <main>
      <BreadCrumbs title="Your Cart" />
      <section className="ul-section-spacing">
        <div className="ul-container">
          <CartView />
        </div>
      </section>
    </main>
  );
}
