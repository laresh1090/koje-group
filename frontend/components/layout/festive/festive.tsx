"use client";

/**
 * Festive touches while a season is on (see data/seasons.ts):
 *  - FestiveBar: a thin greeting bar above the header (closable per tab)
 *  - SeasonEmblem: the season's drawn picture on the logo's K (festiveArt.tsx)
 *  - FestiveEffects: gentle snow at Christmas, home pages only
 *  - SeasonPicker: a local-only switcher to preview each season
 *
 * All client-only: nothing renders on the server, so there is no hydration
 * mismatch and pages without a season are untouched.
 */

import { useSyncExternalStore, type CSSProperties } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { SEASONS, seasonOn, type Season, type SeasonKey } from "@/data/seasons";
import { SEASON_ART } from "./festiveArt";
import { isEssentialsPath, isOriginalsPath, ESSENTIALS_PATH, INITIATIVE_BASE, ORIGINALS_PATH } from "@/utils/sitePath";
import { POPUP_PREVIEW_EVENT } from "@/components/layout/sitePopup";
import F from "./festive.module.css";

const PREVIEW_KEY = "koje_season_preview";
const CLOSED_KEY = "koje_season_bar_closed";
const CHANGE = "koje-season-change";

function readSeason(): Season | null {
  let preview: string | null = null;
  try {
    const q = new URLSearchParams(window.location.search).get("season");
    if (q) sessionStorage.setItem(PREVIEW_KEY, q);
    preview = q ?? sessionStorage.getItem(PREVIEW_KEY);
  } catch {
    /* storage blocked: fall back to the calendar */
  }
  if (preview === "off") return null;
  if (preview && preview in SEASONS) return SEASONS[preview as SeasonKey];
  return seasonOn(new Date());
}

function readClosed(): string | null {
  try {
    return sessionStorage.getItem(CLOSED_KEY);
  } catch {
    return null;
  }
}

function subscribe(cb: () => void) {
  window.addEventListener("popstate", cb);
  window.addEventListener(CHANGE, cb);
  return () => {
    window.removeEventListener("popstate", cb);
    window.removeEventListener(CHANGE, cb);
  };
}

export const useSeason = () => useSyncExternalStore(subscribe, readSeason, () => null);
const useClosed = () => useSyncExternalStore(subscribe, readClosed, () => null);

/* ---------- logo picture ---------- */

/** Put inside a `logoWrap` span next to the logo img. */
export function SeasonEmblem() {
  const season = useSeason();
  if (!season) return null;
  const Art = SEASON_ART[season.key];
  return (
    <span key={season.key} className={`${F.emblem} ${F[`art_${season.key}`]}`}>
      <Art />
    </span>
  );
}

export const logoWrapClass = F.logoWrap;

/* ---------- greeting bar ---------- */

export function FestiveBar() {
  const season = useSeason();
  const closed = useClosed();
  const pathname = usePathname();
  if (!season || closed === season.key) return null;

  const link =
    season.link ??
    (isEssentialsPath(pathname)
      ? { text: "Shop festive looks", href: `${ESSENTIALS_PATH}/shop` }
      : isOriginalsPath(pathname)
        ? { text: "Order your festive outfit", href: `${ORIGINALS_PATH}/collections` }
        : null);

  const Art = SEASON_ART[season.key];

  const close = () => {
    try {
      sessionStorage.setItem(CLOSED_KEY, season.key);
    } catch {
      /* ignore */
    }
    window.dispatchEvent(new Event(CHANGE));
  };

  const style = { "--fb-bg": season.bar.bg, "--fb-fg": season.bar.fg, "--fb-accent": season.bar.accent } as CSSProperties;
  return (
    <div className={F.bar} style={style} role="region" aria-label={`${season.name} greeting`}>
      <p className={F.barText}>
        <span className={F.barIcon}>
          <Art />
        </span>
        <span>{season.greeting}</span>
        {link && (
          <Link href={link.href} className={F.barLink}>
            {link.text} <i className="bi bi-arrow-right" />
          </Link>
        )}
      </p>
      <button type="button" className={F.barClose} onClick={close} aria-label="Close greeting">
        <i className="bi bi-x-lg" />
      </button>
    </div>
  );
}

/* ---------- falling snow ---------- */

const COUNT = 28;
/** Animation runs on the home pages only; inner pages stay calm for shopping and forms. */
const HOME_PATHS = ["/", INITIATIVE_BASE, ORIGINALS_PATH, ESSENTIALS_PATH, "/koje-production"];

export function FestiveEffects() {
  const season = useSeason();
  const pathname = usePathname();
  if (!season?.effect || !HOME_PATHS.includes(pathname.replace(/\/$/, "") || "/")) return null;
  const { effect } = season;
  return (
    <div className={`${F.fx} ${F[`fx_${effect}`]}`} aria-hidden="true">
      {Array.from({ length: COUNT }, (_, i) => {
        // spread evenly but irregularly; fixed per index so it never jumps
        const s = {
          left: `${(i * 37 + 11) % 100}%`,
          "--size": `${4 + (i % 4) * 2}px`,
          "--dur": `${10 + (i % 5) * 2.5}s`,
          "--delay": `${-((i * 7) % 13) * 1.1}s`,
          "--sway": `${i % 2 ? 22 : -22}px`,
        } as CSSProperties;
        return <span key={i} className={F.p} style={s} />;
      })}
    </div>
  );
}

/* ---------- local preview switcher ---------- */

const OPTIONS: { value: string; label: string }[] = [
  { value: "", label: "By date" },
  ...Object.values(SEASONS).map((x) => ({ value: x.key, label: x.name })),
  { value: "off", label: "Off" },
];

const readPreview = () => {
  try {
    return sessionStorage.getItem(PREVIEW_KEY) ?? "";
  } catch {
    return "";
  }
};

/** Local-only preview tools (npm run dev), never on the live site: season switcher + popup. */
export function SeasonPicker() {
  const value = useSyncExternalStore(subscribe, readPreview, () => "");
  if (process.env.NODE_ENV !== "development") return null;

  const pick = (v: string) => {
    try {
      if (v) sessionStorage.setItem(PREVIEW_KEY, v);
      else sessionStorage.removeItem(PREVIEW_KEY);
      sessionStorage.removeItem(CLOSED_KEY);
    } catch {
      /* ignore */
    }
    // drop any ?season= so the address doesn't override the choice
    const url = new URL(window.location.href);
    if (url.searchParams.has("season")) {
      url.searchParams.delete("season");
      window.history.replaceState(window.history.state, "", url);
    }
    window.dispatchEvent(new Event(CHANGE));
  };

  return (
    <div className={F.picker}>
      <label>
        Season preview{" "}
        <select value={value} onChange={(e) => pick(e.target.value)}>
          {OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </label>
      <button type="button" onClick={() => window.dispatchEvent(new Event(POPUP_PREVIEW_EVENT))}>
        Show popup
      </button>
    </div>
  );
}
