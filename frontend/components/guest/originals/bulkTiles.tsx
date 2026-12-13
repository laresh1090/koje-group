"use client";

/* eslint-disable @next/next/no-img-element -- static photos */

import S from "./originals.module.css";

export type BulkTile = { type: string; title: string; text: string; image: string };

/** Event the request form listens for, so a tile can pick the type without reloading the form. */
export const BULK_TYPE_EVENT = "koje:bulk-type";

/** "What We Make" tiles on the bulk orders page. A click opens the request form with that type picked. */
export default function BulkTiles({ tiles }: { tiles: BulkTile[] }) {
  return (
    <div className={S.tiles}>
      {tiles.map((m) => (
        <a
          key={m.title}
          href={`?type=${m.type}#request`}
          className={S.tile}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            window.history.replaceState(null, "", `?type=${m.type}#request`);
            window.dispatchEvent(new CustomEvent(BULK_TYPE_EVENT, { detail: m.type }));
          }}
        >
          <img src={m.image} alt="" loading="lazy" style={{ objectPosition: "center 15%" }} />
          <span className={S.tileCount}>From 10 pieces</span>
          <h3 className={S.tileName}>{m.title}</h3>
          <p className={S.tileText}>{m.text}</p>
          <span className={S.tileLink}>
            Get a quote <i className="bi bi-arrow-right" />
          </span>
        </a>
      ))}
    </div>
  );
}

/** A button that opens the request form with a type picked. */
export function BulkTypeButton({ type, children }: { type: string; children: React.ReactNode }) {
  return (
    <a
      href={`?type=${type}#request`}
      className="ul-btn"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        window.history.replaceState(null, "", `?type=${type}#request`);
        window.dispatchEvent(new CustomEvent(BULK_TYPE_EVENT, { detail: type }));
      }}
    >
      {children}
    </a>
  );
}
