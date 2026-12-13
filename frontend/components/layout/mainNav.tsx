"use client";

import { usePathname } from "next/navigation";
import NavLink from "@/utils/navLink";
import OriginalsNav from "@/components/layout/originalsNav";
import EssentialsNav from "@/components/layout/essentialsNav";
import { isEssentialsPath, isOriginalsPath } from "@/utils/sitePath";

/** Submenu pages that should also light up the "Our Arms" parent tab. */
const ARM_PATHS = [
  "/koje-originals",
  "/initiative",
  "/koje-essentials",
];

/** Same, for the "Get Involved" parent tab. */
const INVOLVEMENT_PATHS = ["/partner", "/volunteer"];

/**
 * The primary site navigation.
 *
 * Rendered twice — once in the desktop header, once inside the mobile sidebar —
 * with CSS deciding which copy is visible. It used to exist once and be
 * physically relocated between the two containers with `appendChild`, but that
 * moved a React-owned node into a different component's subtree, so React's
 * virtual tree no longer matched the real DOM. The resulting hydration mismatch
 * made Next.js recover with a full page reload, which re-ran the move — an
 * endless reload loop. Rendering both copies keeps React in control.
 */
export default function MainNav() {
  // Koje Originals has its own menu (Collection, How To Measure, Order...).
  const pathname = usePathname();
  if (isOriginalsPath(pathname)) return <OriginalsNav />;
  // Koje Essentials (the shop) has its own menu too.
  if (isEssentialsPath(pathname)) return <EssentialsNav />;

  return (
    <nav className="ul-header-nav">
      <NavLink href="/">Home</NavLink>

      <NavLink href="/about">About</NavLink>

      <div className="has-sub-menu">
        <NavLink href="#" activePaths={ARM_PATHS}>Our Arms</NavLink>

        <div className="ul-header-submenu">
          <ul>
            <li><NavLink newPage href="/koje-originals">Koje Originals</NavLink></li>
            <li><NavLink newPage href="/initiative">Koje Initiative</NavLink></li>
            <li><NavLink newPage href="/koje-essentials">Koje Essentials</NavLink></li>
          </ul>
        </div>
      </div>

      <div className="has-sub-menu">
        <NavLink href="/events">Our Events</NavLink>

        <div className="ul-header-submenu">
          <ul>
            <li><NavLink href="/events">Upcoming Events</NavLink></li>
            <li><NavLink href="/events?filter=past">Past Events</NavLink></li>
          </ul>
        </div>
      </div>

      <NavLink href="/media-and-impacts">Media &amp; Impacts </NavLink>

      <div className="has-sub-menu">
        <NavLink href="#" activePaths={INVOLVEMENT_PATHS}>Get Involved</NavLink>

        <div className="ul-header-submenu">
          <ul>
            {/* One entry, not two. "Give to an Event" used to open the events
                list, leaving the visitor to find a Support button on an event
                page — reading between wanting to give and being able to. The
                donate page now carries an optional event picker, so both gifts
                start in the same place. */}
            <li><NavLink href="/donate">Donate</NavLink></li>
            <li><NavLink href="/partner">Partner With Us</NavLink></li>
            <li><NavLink href="/volunteer">Volunteer With Us</NavLink></li>
          </ul>
        </div>
      </div>

      <NavLink href="/contact">Contact Us</NavLink>
    </nav>
  );
}
