"use client";
/* eslint-disable @next/next/no-img-element -- images come from the API's /storage, not Next's optimiser */

import { useState } from "react";
import Link from "@/components/layout/siteLink";
import BreadCrumbs from "@/components/guest/breadCrumbs";
import { ORIGINALS_BASE, bulkHref, collectionHref, genderLabel, naira, orderHref } from "@/data/originals";
import { imageUrl, type OriginalsOutfit } from "@/utils/api";
import OutfitCard from "./outfitCard";
import { OriginalsError, OriginalsLoading, OutfitNotFound } from "./originalsState";
import { useCatalogue, useOutfit } from "./useOriginals";
import S from "./originals.module.css";

/** The whole outfit page: banner, photos, fabric choice, and related designs. */
export default function OutfitView({ slug }: { slug: string }) {
  const { data: outfit, loading, error, retry, notFound } = useOutfit(slug);

  if (loading)
    return (
      <>
        <BreadCrumbs title="Koje Originals" image="/images/i/k010.jpg" />
        <section className="ul-section-spacing">
          <OriginalsLoading label="Loading outfit…" />
        </section>
      </>
    );

  if (notFound || !outfit)
    return (
      <>
        <BreadCrumbs title="Koje Originals" image="/images/i/k010.jpg" />
        <section className="ul-section-spacing">
          {notFound ? <OutfitNotFound /> : <OriginalsError message={error ?? "Could not load this outfit."} retry={retry} />}
        </section>
      </>
    );

  return (
    <>
      <BreadCrumbs title={outfit.name} image={imageUrl(outfit.images[0] ?? null)} />

      <section className="ul-section-spacing">
        <div className="ul-container">
          <OutfitDetail outfit={outfit} />
        </div>
      </section>

      <RelatedOutfits outfit={outfit} />
    </>
  );
}

/** Photos, fabric choice with live price, and the order button — on the theme's donation-details layout. */
function OutfitDetail({ outfit }: { outfit: OriginalsOutfit }) {
  const [image, setImage] = useState(0);
  const [fabricId, setFabricId] = useState(outfit.fabrics[0]?.id);
  const fabric = outfit.fabrics.find((f) => f.id === fabricId) ?? outfit.fabrics[0];

  return (
    <div className="row gy-5 align-items-start">
      <div className="col-lg-6">
        <div className={`ul-donation-details-img ${S.mainImg}`}>
          <img src={imageUrl(outfit.images[image] ?? null)} alt={`${outfit.name}, photo ${image + 1}`} />
        </div>
        {outfit.images.length > 1 && (
          <div className={S.thumbs}>
            {outfit.images.map((src, i) => (
              <button
                key={src + i}
                type="button"
                className={`${S.thumb} ${i === image ? S.thumbOn : ""}`}
                onClick={() => setImage(i)}
                aria-label={`Show photo ${i + 1}`}
                aria-pressed={i === image}
              >
                <img src={imageUrl(src)} alt="" />
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="col-lg-6">
        <div className="ul-donation-details">
          {outfit.collection && (
            <Link href={collectionHref(outfit.collection)} className="ul-section-sub-title">
              {outfit.collection_name} Collection
            </Link>
          )}
          <h2 className="ul-section-title">{outfit.name}</h2>

          <div className={S.metaRow}>
            <span>{genderLabel[outfit.gender]}</span>
            {outfit.lead_time && <span>Ready in {outfit.lead_time}</span>}
            <span>Made to measure</span>
          </div>

          {fabric && (
            <div className="ul-donation-details-raised mb-2">
              {naira(fabric.price)} <span className="target">in {fabric.name}</span>
            </div>
          )}

          {outfit.description && <p className="ul-section-descr">{outfit.description}</p>}

          {outfit.fabrics.length > 0 && (
            <>
              <h3 className={S.blockTitle}>Choose Your Fabric</h3>
              <div className={S.fabrics} role="radiogroup" aria-label="Fabric">
                {outfit.fabrics.map((f) => (
                  <label key={f.id} className={`ul-opt ${S.fabric}`}>
                    <input type="radio" name="fabric" checked={f.id === fabric?.id} onChange={() => setFabricId(f.id)} />
                    <span className={S.fabricTxt}>
                      <b>{f.name}</b>
                      {f.note && <small>{f.note}</small>}
                      <strong>{naira(f.price)}</strong>
                    </span>
                  </label>
                ))}
              </div>
            </>
          )}

          {outfit.details.length > 0 && (
            <>
              <h3 className={S.blockTitle}>What You Get</h3>
              <ul className="ul-volunteer-list" style={{ color: "var(--ul-p)" }}>
                {outfit.details.map((d) => (
                  <li key={d}>{d}</li>
                ))}
              </ul>
            </>
          )}

          <div className="d-flex flex-wrap gap-3 my-4">
            <Link href={orderHref(outfit.slug, fabric?.id)} className="ul-btn">
              <i className="flaticon-fast-forward-double-right-arrows-symbol" /> Order This Outfit
            </Link>
            <Link href={`${ORIGINALS_BASE}/measurements`} className="ul-btn ul-btn--outline">
              <i className="flaticon-fast-forward-double-right-arrows-symbol" /> How to Measure
            </Link>
          </div>

          <div className="ul-donation-details-notice">
            <i className="bi bi-info-circle-fill" style={{ color: "var(--ul-primary)", fontSize: 20 }} />
            <p>
              <strong>No payment online.</strong> After you order, we check your measurements and contact you to
              confirm price, payment and delivery.
            </p>
          </div>

          <div className="ul-donation-details-notice mt-3">
            <i className="bi bi-people-fill" style={{ color: "var(--ul-primary)", fontSize: 20 }} />
            <p>
              <strong>Ordering for a group?</strong> Aso-ebi, groomsmen, a team or a family: we can make this design
              for everyone. <Link href={bulkHref(outfit.slug)}>Get a bulk quote</Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Same collection first, then anything else, so there are always suggestions. */
function RelatedOutfits({ outfit }: { outfit: OriginalsOutfit }) {
  const { data, loading } = useCatalogue();
  if (loading || !data) return null;

  const others = data.outfits.filter((o) => o.slug !== outfit.slug);
  const related = [
    ...others.filter((o) => o.collection === outfit.collection),
    ...others.filter((o) => o.collection !== outfit.collection),
  ].slice(0, 4);
  if (!related.length) return null;

  return (
    <section className="ul-section-spacing pt-0">
      <div className="ul-container">
        <div className="ul-section-heading text-center justify-content-center">
          <div>
            <span className="ul-section-sub-title">You May Also Like</span>
            <h2 className="ul-section-title">More From Koje Originals</h2>
          </div>
        </div>
        <div className="row row-cols-xl-4 row-cols-lg-3 row-cols-sm-2 row-cols-1 gy-4 ul-bs-row">
          {related.map((o) => (
            <div className="col" key={o.slug}>
              <OutfitCard outfit={o} />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
