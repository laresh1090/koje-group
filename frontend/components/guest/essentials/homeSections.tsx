"use client";
/* eslint-disable @next/next/no-img-element -- product photos will come from the API's /storage */

import { useState } from "react";
import Link from "@/components/layout/siteLink";
import { discountPct, shopHref, type Gender, type Product } from "@/data/essentials";
import { useCatalogue } from "./catalogue";
import EssentialsCard from "./essentialsCard";
import { ShopLoading } from "./essentialsState";
import S from "./essentials.module.css";
import O from "@/components/guest/originals/originals.module.css";

/** "Shop By Category" photo tiles, same block as the Originals collection tiles. */
export function CategoryTiles() {
  const products = useCatalogue().data?.products;
  // Counts appear once the catalogue has loaded.
  const countFor = (f: (p: Product) => boolean) => (products ? products.filter(f).length : null);
  const tiles = [
    { name: "Men", text: "Kaftans, shirts and two-piece sets.", href: shopHref({ gender: "men" }), img: "/images/i/23.jpg", count: countFor((p) => p.gender === "men") },
    { name: "Women", text: "Dresses, kaftans and two-piece sets.", href: shopHref({ gender: "women" }), img: "/images/i/k010.jpg", count: countFor((p) => p.gender === "women") },
    { name: "On Sale", text: "Good pieces at better prices, while sizes last.", href: shopHref({ sort: "sale" }), img: "/images/i/28.jpg", count: countFor((p) => discountPct(p) > 0) },
  ];
  return (
    <div className={O.tiles}>
      {tiles.map((t) => (
        <Link key={t.name} href={t.href} className={`${O.tile} ${S.tilePos}`}>
          <img src={t.img} alt="" loading="lazy" />
          {t.count !== null && (
            <span className={O.tileCount}>
              {t.count} {t.count === 1 ? "style" : "styles"}
            </span>
          )}
          <h3 className={O.tileName}>{t.name}</h3>
          <p className={O.tileText}>{t.text}</p>
          <span className={O.tileLink}>
            Shop now <i className="bi bi-arrow-right" />
          </span>
        </Link>
      ))}
    </div>
  );
}

/** Four product cards in the theme's row grid (same as Originals' Customer Favourites). */
function CardRow({ list }: { list: Product[] | null }) {
  if (!list) return <ShopLoading label="Loading products…" />;
  return (
    <div className="row row-cols-xl-4 row-cols-lg-3 row-cols-sm-2 row-cols-1 gy-4 ul-bs-row">
      {list.map((p) => (
        <div className="col" key={p.slug}>
          <EssentialsCard product={p} />
        </div>
      ))}
    </div>
  );
}

/** New arrivals with All / Men / Women filter pills. */
export function NewArrivals() {
  const [tab, setTab] = useState<Gender | "all">("all");
  const products = useCatalogue().data?.products;
  const list = products ? products.filter((p) => p.isNew && (tab === "all" || p.gender === tab)).slice(0, 4) : null;
  return (
    <>
      <div className={O.filters}>
        {(["all", "men", "women"] as const).map((t) => (
          <button
            key={t}
            type="button"
            className={`${O.pill} ${tab === t ? O.pillOn : ""}`}
            aria-pressed={tab === t}
            onClick={() => setTab(t)}
          >
            {t === "all" ? "All" : t === "men" ? "Men" : "Women"}
          </button>
        ))}
      </div>
      <CardRow list={list} />
    </>
  );
}

/** "Customer Favourites": best sellers. */
export function BestSellers() {
  // skip pieces already shown under New Arrivals, then top up with sale items
  const products = useCatalogue().data?.products;
  if (!products) return <CardRow list={null} />;
  const fresh = products.filter((p) => !p.isNew);
  const list = [...fresh.filter((p) => p.bestSeller), ...fresh.filter((p) => !p.bestSeller && discountPct(p) > 0)];
  return <CardRow list={list.slice(0, 4)} />;
}
