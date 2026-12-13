"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

/**
 * Ports the imperative behaviour from the vanilla theme's main.js that React
 * otherwise never runs:
 *  - opening/closing the mobile sidebar
 *  - toggling submenus on tap in mobile
 *  - the "sticky" header class on scroll
 *
 * It deliberately does NOT move the nav between header and sidebar the way the
 * vanilla theme did. `appendChild`-ing a React-rendered node into another
 * component's subtree desynchronised React's virtual tree from the real DOM;
 * the hydration mismatch made Next.js recover by reloading the page, which
 * re-ran the move and looped forever. Both copies are now rendered by
 * <MainNav /> and toggled with CSS instead.
 *
 * It is re-run on every route change so client-side navigation keeps working.
 */
const HeaderInteractions = () => {
  const pathname = usePathname();

  useEffect(() => {
    const sidebar = document.querySelector<HTMLElement>(".ul-sidebar");
    const opener = document.querySelector<HTMLElement>(".ul-header-sidebar-opener");
    const closer = document.querySelector<HTMLElement>(".ul-sidebar-closer");
    const stickyHeader = document.querySelector<HTMLElement>(".to-be-sticky");

    // --- open / close sidebar ---
    const openSidebar = () => sidebar?.classList.add("active");
    const closeSidebar = () => sidebar?.classList.remove("active");
    opener?.addEventListener("click", openSidebar);
    closer?.addEventListener("click", closeSidebar);

    // Close the sidebar only when a REAL navigation link is tapped — not when
    // tapping a submenu parent ("Our Arms"/"Our Events"), which just expands the
    // dropdown. Those parents are the direct <a> of a .has-sub-menu (or href="#").
    const handleSidebarLinkClick = (e: Event) => {
      const target = e.target as HTMLElement;
      const link = target.closest("a");
      if (!link) return;

      const isSubmenuParent =
        link.parentElement?.classList.contains("has-sub-menu") ||
        link.getAttribute("href") === "#" ||
        link.getAttribute("href") === "";

      if (isSubmenuParent) return;

      closeSidebar();
    };
    sidebar?.addEventListener("click", handleSidebarLinkClick);

    // --- mobile submenu toggle ---
    const submenuItems = Array.from(
      document.querySelectorAll<HTMLElement>(".ul-header-nav .has-sub-menu")
    );
    const toggleSubmenu = function (this: HTMLElement, e: Event) {
      if (window.innerWidth >= 992) return;
      // only toggle when the top-level link (not a submenu link) is tapped
      const target = e.target as HTMLElement;
      if (target.closest(".ul-header-submenu")) return;
      e.preventDefault();
      this.classList.toggle("active");
    };
    submenuItems.forEach((item) => item.addEventListener("click", toggleSubmenu));

    // --- sticky header ---
    const onScroll = () => {
      if (!stickyHeader) return;
      stickyHeader.classList.toggle("sticky", window.scrollY > 80);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    return () => {
      window.removeEventListener("scroll", onScroll);
      opener?.removeEventListener("click", openSidebar);
      closer?.removeEventListener("click", closeSidebar);
      sidebar?.removeEventListener("click", handleSidebarLinkClick);
      submenuItems.forEach((item) => item.removeEventListener("click", toggleSubmenu));
    };
  }, [pathname]);

  return null;
};

export default HeaderInteractions;
