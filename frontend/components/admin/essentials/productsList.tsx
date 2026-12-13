"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ApiError, adminEssentials, imageUrl, type EssentialsCategory, type EssentialsProduct } from "@/utils/api";
import { genderLabel, naira, productHref } from "@/data/essentials";
import { errorAlert, successToast } from "@/utils/alert";
import styles from "@/components/admin/originals/originalsAdmin.module.css";

/**
 * Every product, in shop order. Reordering is by the arrows and saves at once;
 * it is only offered on the unfiltered list, where the order shown is the
 * order the shop uses ("Featured").
 */
export default function ProductsList() {
  const [products, setProducts] = useState<EssentialsProduct[]>([]);
  const [categories, setCategories] = useState<EssentialsCategory[]>([]);
  const [gender, setGender] = useState("");
  const [category, setCategory] = useState("");
  const [stock, setStock] = useState<"" | "low" | "out">("");
  const [search, setSearch] = useState("");
  // "Running low" uses the Store Settings number, like the dashboard.
  const [lowAt, setLowAt] = useState(3);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [p, c] = await Promise.all([adminEssentials.products.list(), adminEssentials.categories.list()]);
      setProducts(p.data);
      setCategories(c.data);
      setError(null);
      adminEssentials.settings
        .show()
        .then(({ data }) => setLowAt(data.low_stock_threshold))
        .catch(() => {}); // keep the default
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "We could not load products.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(load, 0);
    return () => clearTimeout(id);
  }, [load]);

  const total = (p: EssentialsProduct) => p.variants.reduce((n, v) => n + v.stock, 0);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter(
      (p) =>
        (!gender || p.gender === gender) &&
        (!category || String(p.category_id) === category) &&
        (stock !== "out" || total(p) === 0) &&
        (stock !== "low" || p.variants.some((v) => v.stock > 0 && v.stock <= lowAt)) &&
        (!q || p.name.toLowerCase().includes(q) || p.variants.some((v) => v.sku?.toLowerCase().includes(q))),
    );
  }, [products, gender, category, stock, search, lowAt]);

  const canReorder = !gender && !category && !stock && !search.trim();

  const move = async (index: number, delta: number) => {
    const next = [...products];
    const [item] = next.splice(index, 1);
    next.splice(index + delta, 0, item);
    setProducts(next);
    try {
      await adminEssentials.products.reorder(next.map((p) => p.id));
    } catch {
      errorAlert("Could not save the new order", "Please try again.");
      load();
    }
  };

  const publish = async (p: EssentialsProduct) => {
    try {
      const res = await adminEssentials.products.publish(p.slug, !p.is_published);
      setProducts((all) => all.map((x) => (x.id === p.id ? res.data : x)));
      successToast(res.data.is_published ? "Now on the shop" : "Hidden from the shop");
    } catch (e) {
      errorAlert("Could not save", e instanceof ApiError ? (e.firstError() ?? e.message) : "Please try again.");
    }
  };

  return (
    <div className="ul-admin-card">
      <div className="ul-admin-header">
        <h1>Products</h1>
        <div className="ul-admin-actions">
          <Link href="/admin/essentials/products/new" className="ul-btn ul-btn--sm">
            <i className="bi bi-plus-lg" aria-hidden="true" /> Add product
          </Link>
        </div>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="koje-toolbar">
        <select className="form-select" value={gender} onChange={(e) => { setGender(e.target.value); setCategory(""); }}>
          <option value="">Men &amp; women</option>
          <option value="men">Men</option>
          <option value="women">Women</option>
        </select>
        <select className="form-select" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">All categories</option>
          {categories
            .filter((c) => !gender || c.gender === gender)
            .map((c) => (
              <option key={c.id} value={c.id}>
                {genderLabel[c.gender]} · {c.name}
              </option>
            ))}
        </select>
        <select className="form-select" value={stock} onChange={(e) => setStock(e.target.value as typeof stock)}>
          <option value="">Any stock</option>
          <option value="low">Running low ({lowAt} or fewer)</option>
          <option value="out">Sold out</option>
        </select>
        <input
          type="search"
          className="form-control w-auto flex-grow-1"
          placeholder="Search by name or SKU"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {!canReorder && products.length > 1 && (
        <p className={styles.sectionHint}>Clear the filters to change the order products appear in the shop.</p>
      )}

      <div className="ul-admin-table-wrapper">
        <table className="ul-admin-table">
          <thead>
            <tr>
              {canReorder && <th style={{ width: 44 }} />}
              <th>Product</th>
              <th>Category</th>
              <th>Price</th>
              <th>Stock</th>
              <th>On the shop</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={7}>Loading…</td>
              </tr>
            )}
            {!loading && filtered.length === 0 && (
              <tr>
                <td colSpan={7}>{products.length ? "No products match." : "No products yet. Add your first one."}</td>
              </tr>
            )}
            {!loading &&
              filtered.map((p) => {
                const index = products.findIndex((x) => x.id === p.id);
                const left = total(p);
                const low = p.variants.filter((v) => v.stock > 0 && v.stock <= lowAt);
                return (
                  <tr key={p.id}>
                    {canReorder && (
                      <td>
                        <span className={styles.reorder}>
                          <button type="button" aria-label="Move up" disabled={index === 0} onClick={() => move(index, -1)}>
                            ▲
                          </button>
                          <button type="button" aria-label="Move down" disabled={index === products.length - 1} onClick={() => move(index, 1)}>
                            ▼
                          </button>
                        </span>
                      </td>
                    )}
                    <td>
                      <div className={styles.rowMain}>
                        {p.images[0] ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img className={styles.thumb} src={imageUrl(p.images[0])} alt="" />
                        ) : (
                          <span className={styles.thumb} />
                        )}
                        <div>
                          <Link href={`/admin/essentials/products/${p.slug}`} className={styles.rowLink}>
                            {p.name}
                          </Link>
                          <div className={styles.muted}>
                            {[p.is_new && "New", p.is_best_seller && "Best seller", p.colors.map((c) => c.name).join(", ")]
                              .filter(Boolean)
                              .join(" · ") || "—"}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td>
                      {genderLabel[p.gender]} · {p.category}
                    </td>
                    <td>
                      {naira(p.price)}
                      {p.compare_at_price && <div className={styles.muted}>was {naira(p.compare_at_price)}</div>}
                    </td>
                    <td>
                      {left === 0 ? (
                        <span className="badge bg-danger">Sold out</span>
                      ) : (
                        <>
                          {left}
                          {low.length > 0 && (
                            <div className="text-warning small">
                              Low: {low.map((v) => `${v.color ? `${v.color} ` : ""}${v.size} (${v.stock})`).join(", ")}
                            </div>
                          )}
                        </>
                      )}
                    </td>
                    <td>
                      <div className="form-check form-switch m-0">
                        <input
                          className="form-check-input"
                          type="checkbox"
                          role="switch"
                          aria-label={`Show ${p.name} on the shop`}
                          checked={!!p.is_published}
                          onChange={() => publish(p)}
                        />
                      </div>
                    </td>
                    <td>
                      <div className="ul-admin-row-actions">
                        <Link href={`/admin/essentials/products/${p.slug}`} className="ul-btn ul-btn--sm ul-btn--outline">
                          Edit
                        </Link>
                        <a href={productHref(p.slug)} target="_blank" rel="noopener" className="ul-btn ul-btn--sm ul-btn--outline" title="View on the site">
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
