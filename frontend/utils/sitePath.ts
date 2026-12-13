/**
 * The Koje Initiative is a site-within-the-site. Its pages are the Koje Group
 * pages with a few differences, served under /initiative/... so a visitor
 * who arrives there stays there: About, Events, Contact and the rest all keep
 * the prefix, and "Home" means the initiative home.
 *
 * Only the pages both sites share are prefixed. Arm pages, admin, vendor and
 * payment-callback URLs are left alone.
 */
export const INITIATIVE_BASE = "/initiative";

const SHARED_PATHS = [
  "/about",
  "/events",
  "/media-and-impacts",
  "/donate",
  "/partner",
  "/volunteer",
  "/contact",
];

export function isInitiativePath(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  return pathname === INITIATIVE_BASE || pathname.startsWith(`${INITIATIVE_BASE}/`);
}

/**
 * Arms with their own Contact page (same page as Koje Group's, served under
 * the arm), so "Contact Us" keeps the visitor inside the arm they are on.
 * Each one needs a matching app/(koje-group)/<arm>/contact/page.tsx.
 */
const ARM_CONTACT_BASES = ["/koje-originals", "/koje-essentials"];

/** Rewrites `href` for the site the visitor is currently on. */
export function toSiteHref(href: string, pathname: string | null | undefined): string {
  const arm = ARM_CONTACT_BASES.find((b) => pathname === b || pathname?.startsWith(`${b}/`));
  if (arm) {
    const path = href.split(/[?#]/)[0];
    return path === "/contact" ? `${arm}${href}` : href;
  }

  if (!isInitiativePath(pathname)) return href;
  if (href === "/") return INITIATIVE_BASE;

  const path = href.split(/[?#]/)[0];
  const shared = SHARED_PATHS.some((p) => path === p || path.startsWith(`${p}/`));
  return shared ? `${INITIATIVE_BASE}${href}` : href;
}

/**
 * Koje Originals (the bespoke clothing arm) has its own header menu, logo link
 * and header button while the visitor is anywhere under /koje-originals.
 */
export const ORIGINALS_PATH = "/koje-originals";

export function isOriginalsPath(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  return pathname === ORIGINALS_PATH || pathname.startsWith(`${ORIGINALS_PATH}/`);
}

/**
 * Koje Essentials (the ready-to-wear shop) likewise has its own menu, logo
 * link, header button and a cart icon under /koje-essentials.
 */
export const ESSENTIALS_PATH = "/koje-essentials";

export function isEssentialsPath(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  return pathname === ESSENTIALS_PATH || pathname.startsWith(`${ESSENTIALS_PATH}/`);
}
