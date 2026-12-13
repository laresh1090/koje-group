/**
 * Festive seasons and occasions. Sample data for the UI stage: the admin
 * "Seasons" screen will own this later (see docs/plans/essentials/00-MASTER-PLAN.md §12).
 *
 * Most occasions move every year (Easter, Ramadan, both Eids, Mother's and
 * Father's Day, Black Friday), so each one is a dated window, not a rule.
 * Islamic dates depend on the moon sighting; admin adjusts them yearly.
 *
 * Each occasion has a small drawn picture on the logo's K
 * (components/layout/festive/festiveArt.tsx).
 *
 * Preview any occasion with ?season=<key> (or ?season=off), or use the
 * "Season preview" switcher shown when running locally.
 */

export type SeasonKey =
  | "christmas"
  | "new-year"
  | "valentines"
  | "ramadan"
  | "mothers-day"
  | "eid-al-fitr"
  | "easter"
  | "eid-al-adha"
  | "fathers-day"
  | "independence"
  | "black-friday";

export type Season = {
  key: SeasonKey;
  name: string;
  /** Greeting in the thin bar above the header. */
  greeting: string;
  /** Only Christmas animates (snow, home pages only). */
  effect: "snow" | null;
  /** Bar link used on every page (otherwise Essentials/Originals pages get their shop link). */
  link?: { text: string; href: string };
  /** Bar colours. The brand purple stays everywhere else. */
  bar: { bg: string; fg: string; accent: string };
};

const EID_BAR = { bg: "#0E4D3E", fg: "#ffffff", accent: "#E2B857" };

export const SEASONS: Record<SeasonKey, Season> = {
  christmas: {
    key: "christmas",
    name: "Christmas",
    greeting: "Merry Christmas from all of us at Koje.",
    effect: "snow",
    bar: { bg: "#7A1424", fg: "#ffffff", accent: "#E9C46A" },
  },
  "new-year": {
    key: "new-year",
    name: "New Year",
    greeting: "Happy New Year from all of us at Koje! Here's to a stylish year ahead.",
    effect: null,
    bar: { bg: "#14213D", fg: "#ffffff", accent: "#E9C46A" },
  },
  valentines: {
    key: "valentines",
    name: "Valentine's Day",
    greeting: "Happy Valentine's from Koje. Show some love this season.",
    effect: null,
    bar: { bg: "#B0174B", fg: "#ffffff", accent: "#FFC2D4" },
  },
  ramadan: {
    key: "ramadan",
    name: "Ramadan",
    greeting: "Ramadan Kareem. Wishing you a peaceful and blessed month.",
    effect: null,
    bar: { bg: "#123B5A", fg: "#ffffff", accent: "#E2B857" },
  },
  "mothers-day": {
    key: "mothers-day",
    name: "Mother's Day",
    greeting: "Happy Mother's Day to every mum who makes it all happen.",
    effect: null,
    bar: { bg: "#F7E1EA", fg: "#5B1F3E", accent: "#C2557F" },
  },
  "eid-al-fitr": {
    key: "eid-al-fitr",
    name: "Eid al-Fitr",
    greeting: "Eid Mubarak! Barka da Sallah. Joy and blessings to you and your family.",
    effect: null,
    bar: EID_BAR,
  },
  easter: {
    key: "easter",
    name: "Easter",
    greeting: "Happy Easter from all of us at Koje. Wishing you joy and new beginnings.",
    effect: null,
    bar: { bg: "#F1E4F8", fg: "#3F1F63", accent: "#D9649A" },
  },
  "eid-al-adha": {
    key: "eid-al-adha",
    name: "Eid al-Adha",
    greeting: "Eid Mubarak! Barka da Sallah. Warm wishes to you and your family.",
    effect: null,
    bar: EID_BAR,
  },
  "fathers-day": {
    key: "fathers-day",
    name: "Father's Day",
    greeting: "Happy Father's Day to the dads who keep us going.",
    effect: null,
    bar: { bg: "#1F3A5F", fg: "#ffffff", accent: "#9CC3E6" },
  },
  independence: {
    key: "independence",
    name: "Independence Day",
    greeting: "Happy Independence Day, Nigeria! Proudly made in Nigeria.",
    effect: null,
    bar: { bg: "#008751", fg: "#ffffff", accent: "#ffffff" },
  },
  "black-friday": {
    key: "black-friday",
    name: "Black Friday",
    greeting: "Black Friday is here: our biggest Koje Essentials deals of the year.",
    effect: null,
    link: { text: "Shop the deals", href: "/koje-essentials/shop?sort=sale" },
    bar: { bg: "#111111", fg: "#ffffff", accent: "#E9C46A" },
  },
};

/**
 * When each occasion shows (inclusive, local dates). Where two overlap, the
 * first in this list wins, so short occasions go before long ones.
 */
export const SEASON_WINDOWS: { key: SeasonKey; start: string; end: string }[] = [
  { key: "christmas", start: "2026-12-01", end: "2026-12-31" },
  { key: "new-year", start: "2027-01-01", end: "2027-01-07" },
  { key: "valentines", start: "2027-02-07", end: "2027-02-14" },
  { key: "mothers-day", start: "2027-03-01", end: "2027-03-07" }, // Mothering Sunday, 7 Mar
  { key: "ramadan", start: "2027-02-08", end: "2027-03-07" }, // about 8 Feb to 9 Mar
  { key: "eid-al-fitr", start: "2027-03-08", end: "2027-03-14" }, // about 10 Mar
  { key: "easter", start: "2027-03-21", end: "2027-04-05" }, // Easter Sunday, 28 Mar
  { key: "eid-al-adha", start: "2027-05-14", end: "2027-05-20" }, // about 17 May
  { key: "fathers-day", start: "2027-06-14", end: "2027-06-20" }, // 20 Jun
  { key: "independence", start: "2027-09-28", end: "2027-10-02" }, // 1 Oct
  { key: "black-friday", start: "2027-11-22", end: "2027-11-29" }, // 26 Nov
  { key: "christmas", start: "2027-12-01", end: "2027-12-31" },
  { key: "new-year", start: "2028-01-01", end: "2028-01-07" },
];

const ymd = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** The occasion showing on a given day, or null. */
export function seasonOn(date: Date): Season | null {
  const day = ymd(date);
  const w = SEASON_WINDOWS.find((s) => day >= s.start && day <= s.end);
  return w ? SEASONS[w.key] : null;
}
