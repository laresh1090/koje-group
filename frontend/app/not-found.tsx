import Link from "next/link";
import BreadCrumbs from "@/components/guest/breadCrumbs";

export const metadata = {
  title: "Page Not Found | Koje Group",
};

export default function NotFound() {
  return (
    <main>
      <BreadCrumbs title="404" />

      <section className="ul-404 ul-section-spacing text-center">
        <div className="ul-404-container">
          <div className="ul-404-img">
            <img src="/assets/img/404-img.png" alt="Page not found" />
          </div>
          <h2 className="ul-section-title">
            Oops! The Page You&apos;re Looking For Isn&apos;t Here
          </h2>
          <p>Sorry about that — the page you requested is not available.</p>
          <Link href="/" className="ul-btn">
            <i className="flaticon-fast-forward-double-right-arrows-symbol" /> Back
            to Home
          </Link>
        </div>
      </section>
    </main>
  );
}
