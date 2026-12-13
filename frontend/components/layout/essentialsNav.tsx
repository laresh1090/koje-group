"use client";

import NavLink from "@/utils/navLink";
import { ABOUT_HREF, ACCOUNT_HREF, ESSENTIALS_BASE, SHOP_HREF, shopHref } from "@/data/essentials";

/**
 * The header menu inside Koje Essentials. Same markup and classes as MainNav,
 * so it inherits the header and mobile-sidebar styling; MainNav swaps to this
 * one on /koje-essentials/... paths.
 */
export default function EssentialsNav() {
  return (
    <nav className="ul-header-nav">
      <NavLink href={ESSENTIALS_BASE}>Home</NavLink>

      <div className="has-sub-menu">
        <NavLink href={SHOP_HREF} activePaths={[SHOP_HREF]}>Shop</NavLink>
        <div className="ul-header-submenu">
          <ul>
            <li><NavLink href={SHOP_HREF}>All Products</NavLink></li>
            <li><NavLink href={shopHref({ gender: "men" })}>Men</NavLink></li>
            <li><NavLink href={shopHref({ gender: "women" })}>Women</NavLink></li>
            <li><NavLink href={shopHref({ sort: "new" })}>New In</NavLink></li>
            <li><NavLink href={shopHref({ sort: "sale" })}>On Sale</NavLink></li>
          </ul>
        </div>
      </div>

      <NavLink href={ABOUT_HREF}>About Us</NavLink>
      <NavLink href={ACCOUNT_HREF}>My Account</NavLink>
      <NavLink href="/contact">Contact Us</NavLink>
    </nav>
  );
}
