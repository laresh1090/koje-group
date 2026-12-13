"use client";
/* eslint-disable @next/next/no-img-element -- images come from the API's /storage, not Next's optimiser */

import Link from "@/components/layout/siteLink";
import { collectionHref } from "@/data/originals";
import { imageUrl } from "@/utils/api";
import OutfitCard from "./outfitCard";
import { OriginalsError, OriginalsLoading } from "./originalsState";
import { useCatalogue } from "./useOriginals";
import S from "./originals.module.css";

/** "Shop By Collection" photo tiles on the Originals home. */
export function CollectionTiles() {
  const { data, loading, error, retry } = useCatalogue();

  if (loading) return <OriginalsLoading />;
  if (error || !data) return <OriginalsError message={error ?? "Could not load the collections."} retry={retry} />;

  return (
    <div className={S.tiles}>
      {data.collections.map((c) => {
        const count = data.outfits.filter((o) => o.collection === c.slug).length;
        // Fall back to the first outfit photo when the collection has no cover yet.
        const cover = c.cover ?? data.outfits.find((o) => o.collection === c.slug)?.images[0] ?? null;
        return (
          <Link key={c.slug} href={collectionHref(c.slug)} className={S.tile}>
            <img src={imageUrl(cover)} alt="" loading="lazy" />
            <span className={S.tileCount}>
              {count} {count === 1 ? "design" : "designs"}
            </span>
            <h3 className={S.tileName}>{c.name}</h3>
            {c.tagline && <p className={S.tileText}>{c.tagline}</p>}
            <span className={S.tileLink}>
              Explore <i className="bi bi-arrow-right" />
            </span>
          </Link>
        );
      })}
    </div>
  );
}

/** "Customer Favourites": the featured outfits (or the first four if none are featured). */
export function FeaturedOutfits() {
  const { data, loading, error, retry } = useCatalogue();

  if (loading) return <OriginalsLoading />;
  if (error || !data) return <OriginalsError message={error ?? "Could not load the outfits."} retry={retry} />;

  const featured = data.outfits.filter((o) => o.is_featured);
  const list = (featured.length ? featured : data.outfits).slice(0, 4);

  return (
    <div className="row row-cols-xl-4 row-cols-lg-3 row-cols-sm-2 row-cols-1 gy-4 ul-bs-row">
      {list.map((o) => (
        <div className="col" key={o.slug}>
          <OutfitCard outfit={o} />
        </div>
      ))}
    </div>
  );
}
