import Sidebar from "@/components/layout/sidebar";
import SearchModal from "@/components/layout/searchModal";
import Header from "@/components/layout/header";
import Footer from "@/components/layout/footer";
import HeaderInteractions from "@/components/layout/headerInteractions";
import Chatbot from "@/components/layout/chatbot/chatbot";
import { FestiveBar, FestiveEffects, SeasonPicker } from "@/components/layout/festive/festive";
import SitePopup from "@/components/layout/sitePopup";

/**
 * The marketing site's chrome: header, footer, off-canvas sidebar and search.
 *
 * These used to live in the root layout, which meant every admin and vendor
 * page carried them too — a second logo above the dashboard's own, the public
 * navbar over the sidebar, and the full site footer with its newsletter
 * sign-up beneath a login form. Scoping them to the (guest) group is what
 * makes the dashboards stand on their own.
 *
 * Anything genuinely global — fonts, providers, the preloader, scroll-to-top —
 * stays in the root layout.
 */

export default function GuestLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <Sidebar />
      <SearchModal />
      {/* festive season greeting + effects (data/seasons.ts) */}
      <FestiveBar />
      <FestiveEffects />
      <Header />
      <HeaderInteractions />
      {children}
      <Footer />
      {/* Site-wide help chat (public pages only, not admin). */}
      <Chatbot />
      <SitePopup />
      <SeasonPicker />
    </>
  );
}
