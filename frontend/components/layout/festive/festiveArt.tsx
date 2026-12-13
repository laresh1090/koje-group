"use client";

/**
 * Hand-drawn seasonal pictures for the logo's K and the greeting bar.
 * Each uses useId so gradients stay unique when the same picture shows in the
 * header, the side menu and the bar at once.
 */

import { useId, type JSX } from "react";
import type { SeasonKey } from "@/data/seasons";

const useUid = () => useId().replace(/[^a-zA-Z0-9]/g, "");

/** Santa hat: snug fur brim, the floppy tip falls back (left) with its pompom. */
function SantaHat() {
  const u = useUid();
  return (
    <svg viewBox="0 0 84 66" aria-hidden="true">
      <defs>
        <linearGradient id={`r${u}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#E8283F" />
          <stop offset="1" stopColor="#9E0C24" />
        </linearGradient>
        <radialGradient id={`w${u}`} cx=".4" cy=".35" r=".75">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset=".7" stopColor="#F4F4F4" />
          <stop offset="1" stopColor="#D9D9D9" />
        </radialGradient>
      </defs>
      {/* body: rises from the brim, bends over and hangs down the back */}
      <path d="M24 50 C26 38 30 30 34 26 C26 23 17 26 12 33 C15 19 30 8 47 9 C64 10 74 28 74 50 Z" fill={`url(#r${u})`} />
      {/* fold shadow where it bends */}
      <path d="M34 26 C30 22 22 22 16 26 C22 19 31 17 38 19 Z" fill="#7A0A1C" opacity=".55" />
      {/* highlight */}
      <path d="M58 16 C66 22 70 32 70 44" stroke="#fff" strokeOpacity=".28" strokeWidth="3" fill="none" strokeLinecap="round" />
      {/* pompom: one soft ball */}
      <circle cx="11" cy="35" r="7.5" fill={`url(#w${u})`} stroke="#D4D4D4" strokeWidth=".9" />
      {/* fur brim: a soft band with a gently bumpy edge */}
      <path
        d="M18 50 Q21 45 25 48 Q29 44 33 48 Q37 44 41 48 Q45 44 49 48 Q53 44 57 48 Q61 44 65 48 Q69 44 73 48 Q78 46 78 52 Q79 59 74 60 Q70 63 65 60 Q61 63 57 60 Q53 63 49 60 Q45 63 41 60 Q37 63 33 60 Q29 63 25 60 Q19 61 18 55 Z"
        fill={`url(#w${u})`}
        stroke="#D4D4D4"
        strokeWidth=".9"
      />
    </svg>
  );
}

/** New Year: purple party hat with gold stripes, a star on top and confetti. */
function PartyHat() {
  const u = useUid();
  return (
    <svg viewBox="0 0 70 74" aria-hidden="true">
      <defs>
        <linearGradient id={`p${u}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#7B45B8" />
          <stop offset="1" stopColor="#4A2275" />
        </linearGradient>
        <clipPath id={`c${u}`}>
          <path d="M35 12 L56 64 L14 64 Z" />
        </clipPath>
      </defs>
      <path d="M35 12 L56 64 L14 64 Z" fill={`url(#p${u})`} />
      <g clipPath={`url(#c${u})`} stroke="#E9C46A" strokeWidth="4">
        <line x1="0" y1="40" x2="70" y2="20" />
        <line x1="0" y1="56" x2="70" y2="36" />
        <line x1="0" y1="72" x2="70" y2="52" />
      </g>
      <ellipse cx="35" cy="64" rx="22" ry="5" fill="#E9C46A" />
      <path d="M35 1 l3 6.3 6.9.7 -5.2 4.6 1.5 6.8 -6.2-3.5 -6.2 3.5 1.5-6.8 -5.2-4.6 6.9-.7 Z" fill="#F4D27A" stroke="#C99A2E" strokeWidth=".8" />
      <g>
        <rect x="4" y="30" width="4" height="7" rx="1" fill="#E8283F" transform="rotate(-25 6 33)" />
        <rect x="60" y="22" width="4" height="7" rx="1" fill="#2BB3A3" transform="rotate(30 62 25)" />
        <circle cx="62" cy="48" r="2.4" fill="#E9C46A" />
        <circle cx="7" cy="52" r="2.2" fill="#F48FB1" />
        <circle cx="12" cy="18" r="1.8" fill="#E9C46A" />
      </g>
    </svg>
  );
}

const HEART = "M30 50 C10 36 4 24 12 14 C18 7 27 9 30 16 C33 9 42 7 48 14 C56 24 50 36 30 50 Z";

/** Valentine's: two glossy hearts drifting up, with a sparkle. */
function Hearts() {
  const u = useUid();
  return (
    <svg viewBox="0 0 66 60" aria-hidden="true">
      <defs>
        <linearGradient id={`h${u}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#F2486F" />
          <stop offset="1" stopColor="#B0174B" />
        </linearGradient>
      </defs>
      <path d={HEART} fill={`url(#h${u})`} transform="translate(0 8)" />
      <path d="M14 24 C14 19 17 16 21 16" stroke="#fff" strokeOpacity=".6" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d={HEART} fill="#FFB3C7" transform="translate(40 0) scale(.45)" />
      <path d="M56 30 l1.5 4 4 1.5 -4 1.5 -1.5 4 -1.5-4 -4-1.5 4-1.5 Z" fill="#FFD3DF" />
    </svg>
  );
}

/** Ramadan: a glowing brass lantern (fanous) on a chain. */
function Lantern() {
  const u = useUid();
  return (
    <svg viewBox="0 0 44 96" aria-hidden="true">
      <defs>
        <radialGradient id={`g${u}`} cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#FFF4C2" />
          <stop offset=".6" stopColor="#FFC85A" />
          <stop offset="1" stopColor="#E8892B" />
        </radialGradient>
        <radialGradient id={`o${u}`} cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#FFD873" stopOpacity=".55" />
          <stop offset="1" stopColor="#FFD873" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="22" cy="50" r="22" fill={`url(#o${u})`} className="koje-glow" />
      <line x1="22" y1="0" x2="22" y2="14" stroke="#B08327" strokeWidth="1.6" />
      <circle cx="22" cy="16" r="2.6" fill="none" stroke="#C99A2E" strokeWidth="1.6" />
      <path d="M10 34 Q22 14 34 34 Z" fill="#D4A63C" />
      <path d="M8 34 H36 L32 66 H12 Z" fill={`url(#g${u})`} stroke="#B08327" strokeWidth="2" strokeLinejoin="round" />
      <g stroke="#B08327" strokeWidth="1.4">
        <line x1="17" y1="34" x2="16" y2="66" />
        <line x1="22" y1="34" x2="22" y2="66" />
        <line x1="27" y1="34" x2="28" y2="66" />
      </g>
      <path d="M14 46 Q22 40 30 46" stroke="#B08327" strokeWidth="1.2" fill="none" />
      <path d="M12 66 H32 L27 75 H17 Z" fill="#D4A63C" />
      <circle cx="22" cy="80" r="2.6" fill="#D4A63C" />
    </svg>
  );
}

/** Eid: a gold crescent with a little star hanging from its tip. */
function CrescentStar() {
  const u = useUid();
  return (
    <svg viewBox="0 0 60 92" aria-hidden="true">
      <defs>
        <linearGradient id={`m${u}g`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F6DA8A" />
          <stop offset="1" stopColor="#C99A2E" />
        </linearGradient>
        <mask id={`m${u}`}>
          <rect width="60" height="92" fill="#fff" />
          <circle cx="36" cy="38" r="17" fill="#000" />
        </mask>
      </defs>
      <line x1="24" y1="0" x2="24" y2="22" stroke="#C99A2E" strokeWidth="1.4" />
      <circle cx="26" cy="44" r="22" fill={`url(#m${u}g)`} mask={`url(#m${u})`} />
      {/* thread + star from the lower tip */}
      <line x1="44" y1="58" x2="44" y2="70" stroke="#C99A2E" strokeWidth="1.2" />
      <path d="M44 69 l2.6 5.4 5.9.7 -4.4 4 1.2 5.8 -5.3-3 -5.3 3 1.2-5.8 -4.4-4 5.9-.7 Z" fill={`url(#m${u}g)`} />
      <path d="M50 22 l1.2 3 3 1.2 -3 1.2 -1.2 3 -1.2-3 -3-1.2 3-1.2 Z" fill="#F6DA8A" />
    </svg>
  );
}

/** Easter: painted eggs tucked in a little nest, with a daisy. */
function EggNest() {
  return (
    <svg viewBox="0 0 84 56" aria-hidden="true">
      <ellipse cx="30" cy="26" rx="11" ry="15" fill="#F6B3CF" />
      <path d="M19.5 24 l3.5-3 3.5 3 3.5-3 3.5 3 3.5-3 3.5 3" stroke="#fff" strokeWidth="2" fill="none" />
      <ellipse cx="54" cy="25" rx="11" ry="15" fill="#B9A3E3" />
      <g fill="#fff">
        <circle cx="50" cy="20" r="1.9" />
        <circle cx="57" cy="23" r="1.9" />
        <circle cx="52" cy="29" r="1.9" />
        <circle cx="59" cy="31" r="1.6" />
      </g>
      <ellipse cx="42" cy="30" rx="10" ry="13" fill="#9ED9C4" />
      <path d="M32.5 28 H51.5 M33 33 H51" stroke="#fff" strokeWidth="2" />
      {/* nest */}
      <path d="M10 36 C14 52 70 52 74 36 C60 42 24 42 10 36 Z" fill="#A9773E" />
      <g stroke="#7C5226" strokeWidth="1.6" fill="none" strokeLinecap="round">
        <path d="M14 40 C30 46 54 46 70 40" />
        <path d="M18 45 C34 50 50 50 66 45" />
        <path d="M8 36 C20 33 30 40 40 37" />
        <path d="M44 38 C56 34 66 40 76 35" />
      </g>
      {/* daisy */}
      <g transform="translate(74 30)">
        {[0, 60, 120, 180, 240, 300].map((r) => (
          <ellipse key={r} cx="0" cy="-5" rx="2.6" ry="4.5" fill="#fff" stroke="#eee" strokeWidth=".5" transform={`rotate(${r})`} />
        ))}
        <circle r="2.8" fill="#F5C242" />
      </g>
    </svg>
  );
}

/** Mother's Day: a small bouquet of tulips tied with a bow. */
function Bouquet() {
  const tulip = (x: number, y: number, c: string, r: number) => (
    <g transform={`translate(${x} ${y}) rotate(${r})`}>
      <path d="M-7 0 C-8 -10 -4 -16 0 -12 C4 -16 8 -10 7 0 C5 6 -5 6 -7 0 Z" fill={c} />
      <path d="M0 -12 C-2 -6 -2 0 0 4" stroke="#fff" strokeOpacity=".35" strokeWidth="1.4" fill="none" />
    </g>
  );
  return (
    <svg viewBox="0 0 60 80" aria-hidden="true">
      <g stroke="#4F9A4A" strokeWidth="2.4" fill="none" strokeLinecap="round">
        <path d="M30 70 C28 50 18 38 16 26" />
        <path d="M30 70 C30 50 30 36 30 22" />
        <path d="M30 70 C32 50 42 38 45 27" />
      </g>
      <path d="M30 60 C20 54 14 46 12 40 C20 44 26 50 30 58 Z" fill="#5FB15A" />
      <path d="M30 60 C40 54 46 46 49 41 C41 44 34 50 30 58 Z" fill="#5FB15A" />
      {tulip(16, 26, "#F07FA6", -18)}
      {tulip(45, 27, "#B58BE0", 18)}
      {tulip(30, 22, "#FF8A65", 0)}
      {/* bow */}
      <path d="M30 62 C22 56 18 62 22 66 C25 68 28 64 30 62 C32 64 35 68 38 66 C42 62 38 56 30 62 Z" fill="#C2557F" />
      <path d="M29 63 L25 76 M31 63 L35 76" stroke="#C2557F" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="30" cy="62" r="2.6" fill="#9E3D63" />
    </svg>
  );
}

/** Father's Day: a smart navy fedora with a band. */
function Fedora() {
  const u = useUid();
  return (
    <svg viewBox="0 0 84 46" aria-hidden="true">
      <defs>
        <linearGradient id={`f${u}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#35557F" />
          <stop offset="1" stopColor="#1F3A5F" />
        </linearGradient>
      </defs>
      <ellipse cx="42" cy="36" rx="40" ry="8" fill="#1A3050" />
      <path d="M20 34 C18 22 22 8 32 6 C36 5 39 9 42 9 C45 9 48 5 52 6 C62 8 66 22 64 34 Z" fill={`url(#f${u})`} />
      <path d="M42 9 C40 14 40 20 42 24" stroke="#16294A" strokeWidth="2" fill="none" />
      <path d="M20.5 27 C34 30 50 30 63.5 27 L64 34 C50 37 34 37 20 34 Z" fill="#C9A66B" />
      <path d="M30 12 C26 18 25 24 25 28" stroke="#fff" strokeOpacity=".22" strokeWidth="2.4" fill="none" strokeLinecap="round" />
    </svg>
  );
}

/** Independence Day: a green-white-green flag waving on a pole. */
function NigeriaFlag() {
  const u = useUid();
  return (
    <svg viewBox="0 0 64 74" aria-hidden="true">
      <defs>
        <clipPath id={`w${u}`}>
          <path d="M9 8 C20 2 32 14 56 8 V38 C32 44 20 32 9 38 Z" />
        </clipPath>
      </defs>
      <line x1="8" y1="4" x2="8" y2="72" stroke="#8D8D8D" strokeWidth="3" strokeLinecap="round" />
      <circle cx="8" cy="4" r="3.4" fill="#E2B857" />
      <g clipPath={`url(#w${u})`} className="koje-wave">
        <rect x="9" y="0" width="15.7" height="46" fill="#008751" />
        <rect x="24.7" y="0" width="15.6" height="46" fill="#fff" />
        <rect x="40.3" y="0" width="15.7" height="46" fill="#008751" />
      </g>
      <path d="M9 8 C20 2 32 14 56 8 V38 C32 44 20 32 9 38 Z" fill="none" stroke="#000" strokeOpacity=".08" />
    </svg>
  );
}

/** Black Friday: a black shopping bag with a gold sale tag. */
function SaleBag() {
  return (
    <svg viewBox="0 0 70 72" aria-hidden="true">
      {/* gold handle + trim so the bag reads on the black greeting bar too */}
      <path d="M20 22 C20 8 42 8 42 22" stroke="#E9C46A" strokeWidth="3.4" fill="none" />
      <path d="M10 22 H52 L55 68 H7 Z" fill="#161616" stroke="#E9C46A" strokeWidth="2" strokeLinejoin="round" />
      <path d="M10 22 H52 L52.6 30 H9.4 Z" fill="#2A2A2A" />
      <text x="31" y="56" textAnchor="middle" fontSize="20" fontWeight="800" fill="#E9C46A" fontFamily="system-ui, sans-serif">
        %
      </text>
      {/* tag */}
      <g transform="rotate(18 56 36)">
        <path d="M50 30 H66 V48 H50 L45 39 Z" fill="#E9C46A" />
        <circle cx="50.5" cy="39" r="1.8" fill="#161616" />
        <path d="M54 36 H63 M54 42 H61" stroke="#8A6A1E" strokeWidth="1.6" strokeLinecap="round" />
      </g>
    </svg>
  );
}

export const SEASON_ART: Record<SeasonKey, () => JSX.Element> = {
  christmas: SantaHat,
  "new-year": PartyHat,
  valentines: Hearts,
  ramadan: Lantern,
  "mothers-day": Bouquet,
  "eid-al-fitr": CrescentStar,
  easter: EggNest,
  "eid-al-adha": CrescentStar,
  "fathers-day": Fedora,
  independence: NigeriaFlag,
  "black-friday": SaleBag,
};
