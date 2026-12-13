"use client";

import NavLink from "@/utils/navLink";
import { ORIGINALS_BASE, collectionHref } from "@/data/originals";
import { useCatalogue } from "@/components/guest/originals/useOriginals";

const COLLECTION_PATHS = [`${ORIGINALS_BASE}/collections`];

/**
 * The header menu while the visitor is inside Koje Originals. Same markup and
 * classes as MainNav, so it inherits the header and mobile-sidebar styling;
 * MainNav swaps to this one on /koje-originals/... paths.
 *
 * There is no "Order" item: an order always starts from an outfit, so the way
 * in is the collection.
 */
export default function OriginalsNav() {
  // Collection names come from the API; the menu still works before they load.
  const { data } = useCatalogue();

  return (
    <nav className="ul-header-nav">
      <NavLink href={ORIGINALS_BASE}>Home</NavLink>

      <div className="has-sub-menu">
        <NavLink href={collectionHref()} activePaths={COLLECTION_PATHS}>
          Collection
        </NavLink>
        <div className="ul-header-submenu">
          <ul>
            <li>
              <NavLink href={collectionHref()}>All Designs</NavLink>
            </li>
            {data?.collections.map((c) => (
              <li key={c.slug}>
                <NavLink href={collectionHref(c.slug)}>{c.name}</NavLink>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <NavLink href={`${ORIGINALS_BASE}/measurements`}>How To Measure</NavLink>
      <NavLink href={`${ORIGINALS_BASE}/uniforms`}>Uniforms</NavLink>
      <NavLink href={`${ORIGINALS_BASE}/bulk-production`}>Bulk Order</NavLink>
      <NavLink href="/contact">Contact Us</NavLink>
    </nav>
  );
}
