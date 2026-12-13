"use client";

import { useMemo, useState } from "react";
import type { OriginalsGender } from "@/utils/api";
import OutfitCard from "./outfitCard";
import { OriginalsError, OriginalsLoading } from "./originalsState";
import { useCatalogue } from "./useOriginals";
import S from "./originals.module.css";

type GenderFilter = "all" | Exclude<OriginalsGender, "unisex">;

/** Every outfit as donation-style cards, filterable by collection and by who it is for. */
export default function CollectionGallery({ initialCollection }: { initialCollection?: string }) {
  const { data, loading, error, retry } = useCatalogue();
  const [picked, setCollection] = useState<string>(initialCollection ?? "all");
  const [gender, setGender] = useState<GenderFilter>("all");

  const collections = useMemo(() => data?.collections ?? [], [data]);
  // An unknown ?collection= (renamed or retired) falls back to everything.
  const collection = picked === "all" || collections.some((c) => c.slug === picked) ? picked : "all";

  const outfits = useMemo(
    () =>
      (data?.outfits ?? []).filter(
        (o) =>
          (collection === "all" || o.collection === collection) &&
          // Unisex pieces show under both Women and Men.
          (gender === "all" || o.gender === gender || o.gender === "unisex")
      ),
    [data, collection, gender]
  );

  if (loading) return <OriginalsLoading label="Loading the collection…" />;
  if (error || !data) return <OriginalsError message={error ?? "Could not load the collection."} retry={retry} />;

  const pill = (on: boolean) => `${S.pill} ${on ? S.pillOn : ""}`;

  return (
    <>
      <div className={S.filters}>
        <button type="button" className={pill(collection === "all")} aria-pressed={collection === "all"} onClick={() => setCollection("all")}>
          All Collections
        </button>
        {collections.map((c) => (
          <button
            key={c.slug}
            type="button"
            className={pill(collection === c.slug)}
            aria-pressed={collection === c.slug}
            onClick={() => setCollection(c.slug)}
          >
            {c.name}
          </button>
        ))}

        <span className={S.divider} aria-hidden />

        {(
          [
            ["all", "Everyone"],
            ["women", "Women"],
            ["men", "Men"],
          ] as const
        ).map(([id, label]) => (
          <button key={id} type="button" className={pill(gender === id)} aria-pressed={gender === id} onClick={() => setGender(id)}>
            {label}
          </button>
        ))}
      </div>

      {outfits.length > 0 ? (
        <div className="row row-cols-xl-4 row-cols-lg-3 row-cols-sm-2 row-cols-1 gy-4 ul-bs-row">
          {outfits.map((o) => (
            <div className="col" key={o.slug}>
              <OutfitCard outfit={o} />
            </div>
          ))}
        </div>
      ) : (
        <p className="text-center ul-section-descr">No designs match these filters yet.</p>
      )}
    </>
  );
}
