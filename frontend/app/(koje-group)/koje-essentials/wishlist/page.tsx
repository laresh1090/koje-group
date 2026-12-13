import type { Metadata } from "next";
import BreadCrumbs from "@/components/guest/breadCrumbs";
import WishlistView from "@/components/guest/essentials/wishlistView";

export const metadata: Metadata = { title: "Your Wish List | Koje Essentials" };

export default function WishlistPage() {
  return (
    <main>
      <BreadCrumbs title="Your Wish List" />
      <section className="ul-section-spacing">
        <div className="ul-container">
          <WishlistView />
        </div>
      </section>
    </main>
  );
}
