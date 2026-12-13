"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ApiError, adminOriginals, imageUrl, type OriginalsCollection, type OriginalsOutfit } from "@/utils/api";
import { genderLabel, naira, outfitHref } from "@/data/originals";
import { errorAlert, successToast } from "@/utils/alert";
import styles from "./originalsAdmin.module.css";

/**
 * Every outfit, in shop order. Reordering is by the arrows and saves at once;
 * it is only offered on the unfiltered list, where the order shown is the
 * order the shop uses.
 */
export default function OutfitsList() {
  const [outfits, setOutfits] = useState<OriginalsOutfit[]>([]);
  const [collections, setCollections] = useState<OriginalsCollection[]>([]);
  const [collection, setCollection] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [o, c] = await Promise.all([adminOriginals.outfits.list(), adminOriginals.collections.list()]);
      setOutfits(o.data);
      setCollections(c.data);
      setError(null);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "We could not load outfits.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(load, 0);
    return () => clearTimeout(id);
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return outfits.filter(
      (o) => (!collection || o.collection === collection) && (!q || o.name.toLowerCase().includes(q))
    );
  }, [outfits, collection, search]);

  const canReorder = !collection && !search.trim();

  const move = async (index: number, delta: number) => {
    const next = [...outfits];
    const [item] = next.splice(index, 1);
    next.splice(index + delta, 0, item);
    setOutfits(next);
    try {
      await adminOriginals.outfits.reorder(next.map((o) => o.id));
    } catch {
      errorAlert("Could not save the new order", "Please try again.");
      load();
    }
  };

  const save = async (o: OriginalsOutfit, change: Partial<Pick<OriginalsOutfit, "is_published" | "is_featured">>) => {
    const col = collections.find((c) => c.slug === o.collection);
    if (!col) return;
    try {
      const res = await adminOriginals.outfits.update(o.slug, {
        collection_id: col.id,
        name: o.name,
        gender: o.gender,
        summary: o.summary,
        description: o.description,
        lead_time: o.lead_time,
        details: o.details,
        images: o.images,
        is_featured: change.is_featured ?? o.is_featured,
        is_published: change.is_published ?? o.is_published,
        fabrics: o.fabrics.map((f) => ({ id: f.id, name: f.name, note: f.note, price: f.price, is_active: f.is_active })),
      });
      setOutfits((all) => all.map((x) => (x.id === o.id ? { ...res.data, orders_count: o.orders_count } : x)));
      successToast("Saved");
    } catch (e) {
      errorAlert("Could not save", e instanceof ApiError ? (e.firstError() ?? e.message) : "Please try again.");
    }
  };

  return (
    <div className="ul-admin-card">
      <div className="ul-admin-header">
        <h1>Outfits</h1>
        <div className="ul-admin-actions">
          <Link href="/admin/originals/outfits/new" className="ul-btn ul-btn--sm">
            <i className="bi bi-plus-lg" aria-hidden="true" /> Add outfit
          </Link>
        </div>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="koje-toolbar">
        <select className="form-select" value={collection} onChange={(e) => setCollection(e.target.value)}>
          <option value="">All collections</option>
          {collections.map((c) => (
            <option key={c.id} value={c.slug}>
              {c.name}
            </option>
          ))}
        </select>
        <input
          type="search"
          className="form-control w-auto flex-grow-1"
          placeholder="Search by name"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {!canReorder && outfits.length > 1 && (
        <p className={styles.sectionHint}>Clear the filters to change the order outfits appear in the shop.</p>
      )}

      <div className="ul-admin-table-wrapper">
        <table className="ul-admin-table">
          <thead>
            <tr>
              {canReorder && <th style={{ width: 44 }} />}
              <th>Outfit</th>
              <th>Collection</th>
              <th>Prices</th>
              <th>Orders</th>
              <th>On the shop</th>
              <th>Featured</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={8}>Loading…</td>
              </tr>
            )}
            {!loading && filtered.length === 0 && (
              <tr>
                <td colSpan={8}>{outfits.length ? "No outfits match." : "No outfits yet. Add your first one."}</td>
              </tr>
            )}
            {!loading &&
              filtered.map((o) => {
                const index = outfits.findIndex((x) => x.id === o.id);
                const active = o.fabrics.filter((f) => f.is_active !== false);
                const prices = active.map((f) => f.price);
                return (
                  <tr key={o.id}>
                    {canReorder && (
                      <td>
                        <span className={styles.reorder}>
                          <button type="button" aria-label="Move up" disabled={index === 0} onClick={() => move(index, -1)}>
                            ▲
                          </button>
                          <button
                            type="button"
                            aria-label="Move down"
                            disabled={index === outfits.length - 1}
                            onClick={() => move(index, 1)}
                          >
                            ▼
                          </button>
                        </span>
                      </td>
                    )}
                    <td>
                      <div className={styles.rowMain}>
                        {o.images[0] ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img className={styles.thumb} src={imageUrl(o.images[0]) ?? ""} alt="" />
                        ) : (
                          <span className={styles.thumb} />
                        )}
                        <div>
                          <Link href={`/admin/originals/outfits/${o.slug}`} className={styles.rowLink}>
                            {o.name}
                          </Link>
                          <div className={styles.muted}>
                            {genderLabel[o.gender]} · {o.lead_time || "no timing set"}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td>{o.collection_name}</td>
                    <td>
                      {prices.length ? (
                        <>
                          {naira(Math.min(...prices))}
                          {prices.length > 1 && ` – ${naira(Math.max(...prices))}`}
                          <div className={styles.muted}>
                            {active.length} fabric{active.length === 1 ? "" : "s"}
                          </div>
                        </>
                      ) : (
                        <span className="text-danger">No active fabric</span>
                      )}
                    </td>
                    <td>{o.orders_count ?? 0}</td>
                    <td>
                      <div className="form-check form-switch m-0">
                        <input
                          className="form-check-input"
                          type="checkbox"
                          role="switch"
                          aria-label={`Show ${o.name} on the shop`}
                          checked={!!o.is_published}
                          onChange={() => save(o, { is_published: !o.is_published })}
                        />
                      </div>
                    </td>
                    <td>
                      <div className="form-check form-switch m-0">
                        <input
                          className="form-check-input"
                          type="checkbox"
                          role="switch"
                          aria-label={`Feature ${o.name} on the Originals home page`}
                          checked={o.is_featured}
                          onChange={() => save(o, { is_featured: !o.is_featured })}
                        />
                      </div>
                    </td>
                    <td>
                      <div className="ul-admin-row-actions">
                        <Link href={`/admin/originals/outfits/${o.slug}`} className="ul-btn ul-btn--sm ul-btn--outline">
                          Edit
                        </Link>
                        <a
                          href={outfitHref(o.slug)}
                          target="_blank"
                          rel="noopener"
                          className="ul-btn ul-btn--sm ul-btn--outline"
                          title="View on the site"
                        >
                          <i className="bi bi-box-arrow-up-right" aria-hidden="true" />
                          <span className="visually-hidden">View on the site</span>
                        </a>
                      </div>
                    </td>
                  </tr>
                );
              })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
