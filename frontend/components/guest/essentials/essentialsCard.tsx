"use client";
/* eslint-disable @next/next/no-img-element -- product photos will come from the API's /storage */
import Link from "@/components/layout/siteLink";
import { discountPct, genderLabel, inStock, naira, productHref, type Product } from "@/data/essentials";
import WishButton from "./wishButton";
import O from "@/components/guest/originals/originals.module.css";
import S from "./essentials.module.css";

/** Product card in the same theme block as the Originals outfit card (.ul-donation). */
export default function EssentialsCard({ product }: { product: Product }) {
  const href = productHref(product.slug);
  const off = discountPct(product);
  const sizes = product.sizes.filter((s) => s.stock > 0).map((s) => s.label);
  const available = inStock(product);

  return (
    <div className={`ul-donation ul-donation--inner ${O.card}`}>
      <div className={`ul-donation-img ${S.homeImg}`}>
        <Link href={href} className="d-block">
          <img src={product.images[0]} alt={product.name} loading="lazy" />
        </Link>
        <span className="tag">
          {genderLabel[product.gender]} · {product.category}
          {off > 0 && ` · -${off}%`}
        </span>
        <WishButton slug={product.slug} name={product.name} className={S.cardWish} />
      </div>

      <div className={O.cardTxt}>
        <Link href={href} className="ul-donation-title">
          {product.name}
        </Link>
        <p className="ul-donation-descr">{product.summary}</p>

        <div className={O.cardMeta}>
          <span className={O.cardPrice}>
            <small>{off > 0 ? <s>{naira(product.compareAt!)}</s> : "Price"}</small>
            {naira(product.price)}
          </span>
          <span className={O.cardLead}>
            {available ? (sizes.length > 1 ? `${sizes[0]} – ${sizes[sizes.length - 1]}` : `Size ${sizes[0]}`) : "Sold out"}
          </span>
        </div>
      </div>

      <Link href={href} className="ul-donation-btn">
        {available ? "Shop Now" : "View Item"} <i className="flaticon-up-right-arrow" />
      </Link>
    </div>
  );
}
