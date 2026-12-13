/* eslint-disable @next/next/no-img-element -- images come from the API's /storage, not Next's optimiser */
import Link from "@/components/layout/siteLink";
import { coverImage, fromPrice, genderLabel, naira, orderHref, outfitHref } from "@/data/originals";
import type { OriginalsOutfit } from "@/utils/api";
import S from "./originals.module.css";

/** One outfit, on the theme's donation card: photo with tag, title, price, and the tab button. */
export default function OutfitCard({ outfit }: { outfit: OriginalsOutfit }) {
  return (
    <div className={`ul-donation ul-donation--inner ${S.card}`}>
      <Link href={outfitHref(outfit.slug)} className="ul-donation-img d-block">
        <img src={coverImage(outfit)} alt={outfit.name} loading="lazy" />
        <span className="tag">
          {outfit.collection_name ? `${outfit.collection_name} · ` : ""}
          {genderLabel[outfit.gender]}
        </span>
      </Link>

      <div className={S.cardTxt}>
        <Link href={outfitHref(outfit.slug)} className="ul-donation-title">
          {outfit.name}
        </Link>
        <p className="ul-donation-descr">{outfit.summary}</p>

        <div className={S.cardMeta}>
          <span className={S.cardPrice}>
            <small>Starting from</small>
            {naira(fromPrice(outfit))}
          </span>
          {outfit.lead_time && (
            <span className={S.cardLead}>
              <i className="bi bi-clock" /> {outfit.lead_time}
            </span>
          )}
        </div>
      </div>

      <Link href={orderHref(outfit.slug)} className="ul-donation-btn">
        Order Now <i className="flaticon-up-right-arrow" />
      </Link>
    </div>
  );
}
