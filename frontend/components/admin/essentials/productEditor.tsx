"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ApiError,
  admin,
  adminEssentials,
  imageUrl,
  type EssentialsCategory,
  type EssentialsProduct,
  type EssentialsProductInput,
} from "@/utils/api";
import { SIZES, genderLabel, naira, productHref } from "@/data/essentials";
import { successToast } from "@/utils/alert";
import styles from "@/components/admin/originals/originalsAdmin.module.css";

type ColorRow = { key: string; id?: number; name: string; hex: string };

type Form = {
  category_id: string;
  name: string;
  summary: string;
  details: string[];
  price: string;
  compare_at_price: string;
  is_new: boolean;
  is_best_seller: boolean;
  is_published: boolean;
  images: string[];
  colors: ColorRow[];
  /** Stock per `${colorKey}|${size}`. Empty = this size isn't sold in this colour. */
  stock: Record<string, string>;
  /** Existing SKUs, kept as they are when stock is edited. */
  skus: Record<string, string | null>;
};

let rowKey = 0;
const newKey = () => `c${++rowKey}`;
/** The stock row used when a product has no colours. */
const NO_COLOR = "none";

const blankColor = (): ColorRow => ({ key: newKey(), name: "", hex: "#5b2c8f" });

const EMPTY: Form = {
  category_id: "",
  name: "",
  summary: "",
  details: [""],
  price: "",
  compare_at_price: "",
  is_new: true,
  is_best_seller: false,
  is_published: true,
  images: [],
  colors: [blankColor()],
  stock: {},
  skus: {},
};

const fromProduct = (p: EssentialsProduct): Form => {
  const colors = p.colors.map((c) => ({ key: newKey(), id: c.id, name: c.name, hex: c.hex }));
  const keyFor = (colorId: number | null) =>
    colorId === null ? NO_COLOR : (colors.find((c) => c.id === colorId)?.key ?? NO_COLOR);
  const stock: Record<string, string> = {};
  const skus: Record<string, string | null> = {};
  for (const v of p.variants) {
    stock[`${keyFor(v.color_id)}|${v.size}`] = String(v.stock);
    skus[`${keyFor(v.color_id)}|${v.size}`] = v.sku ?? null;
  }
  return {
    category_id: String(p.category_id),
    name: p.name,
    summary: p.summary ?? "",
    details: p.details.length ? p.details : [""],
    price: String(p.price),
    compare_at_price: p.compare_at_price ? String(p.compare_at_price) : "",
    is_new: p.is_new,
    is_best_seller: p.is_best_seller,
    is_published: p.is_published !== false,
    images: p.images,
    colors,
    stock,
    skus,
  };
};

/**
 * Add or edit a product: details, photos, colours and stock per colour and
 * size, saved together. `slug` absent means a new product.
 */
export default function ProductEditor({ slug }: { slug?: string }) {
  const router = useRouter();
  const [categories, setCategories] = useState<EssentialsCategory[]>([]);
  const [form, setForm] = useState<Form>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string[]>>({});

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const cats = (await adminEssentials.categories.list()).data;
        if (!active) return;
        setCategories(cats);
        if (slug) {
          const p = (await adminEssentials.products.show(slug)).data;
          if (active) setForm(fromProduct(p));
        } else {
          setForm((f) => ({ ...f, category_id: String(cats[0]?.id ?? "") }));
        }
      } catch (e) {
        if (active) setError(e instanceof ApiError ? e.message : "We could not load this product.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [slug]);

  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => ({ ...f, [key]: value }));

  const setColor = (i: number, change: Partial<ColorRow>) =>
    setForm((f) => ({ ...f, colors: f.colors.map((row, j) => (j === i ? { ...row, ...change } : row)) }));

  const setStock = (k: string, value: string) => setForm((f) => ({ ...f, stock: { ...f.stock, [k]: value } }));

  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    const list = Array.from(files).slice(0, 12 - form.images.length);
    setUploading((n) => n + list.length);
    for (const file of list) {
      try {
        const res = await admin.uploadImage(file);
        setForm((f) => ({ ...f, images: [...f.images, res.url] }));
      } catch (e) {
        setError(e instanceof ApiError ? (e.firstError() ?? e.message) : "A photo failed to upload.");
      } finally {
        setUploading((n) => n - 1);
      }
    }
  };

  const movePhoto = (i: number, delta: number) =>
    setForm((f) => {
      const images = [...f.images];
      const [img] = images.splice(i, 1);
      images.splice(i + delta, 0, img);
      return { ...f, images };
    });

  // Colours with a name; with none, stock is kept per size only.
  const namedColors = form.colors.filter((c) => c.name.trim());
  const stockRows = namedColors.length ? namedColors.map((c) => ({ key: c.key, label: c.name.trim(), hex: c.hex })) : [{ key: NO_COLOR, label: "All", hex: "" }];

  const payload = (): EssentialsProductInput => ({
    category_id: Number(form.category_id),
    name: form.name.trim(),
    summary: form.summary.trim() || null,
    details: form.details.map((d) => d.trim()).filter(Boolean),
    price: Number(form.price),
    compare_at_price: form.compare_at_price.trim() ? Number(form.compare_at_price) : null,
    is_new: form.is_new,
    is_best_seller: form.is_best_seller,
    is_published: form.is_published,
    images: form.images,
    colors: namedColors.map((c) => ({ ...(c.id ? { id: c.id } : {}), name: c.name.trim(), hex: c.hex })),
    variants: stockRows.flatMap((row) =>
      SIZES.filter((size) => (form.stock[`${row.key}|${size}`] ?? "").trim() !== "").map((size) => ({
        color: row.key === NO_COLOR ? null : row.label,
        size,
        stock: Math.max(0, Math.floor(Number(form.stock[`${row.key}|${size}`]))),
        sku: form.skus[`${row.key}|${size}`] ?? null,
      })),
    ),
  });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setErrors({});
    try {
      const res = slug ? await adminEssentials.products.update(slug, payload()) : await adminEssentials.products.create(payload());
      successToast(slug ? "Product saved" : "Product added");
      if (!slug || res.data.slug !== slug) router.replace(`/admin/essentials/products/${res.data.slug}`);
      else setForm(fromProduct(res.data));
    } catch (err) {
      if (err instanceof ApiError) {
        setErrors(err.errors ?? {});
        setError(err.firstError() ?? err.message);
      } else {
        setError("Could not save the product.");
      }
      window.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!slug || !window.confirm(`Delete "${form.name}"? This cannot be undone. To hide it instead, untick "Show on the shop".`)) return;
    try {
      await adminEssentials.products.remove(slug);
      successToast("Product deleted");
      router.replace("/admin/essentials/products");
    } catch (e) {
      setError(e instanceof ApiError ? (e.firstError() ?? e.message) : "Could not delete.");
    }
  };

  const fieldError = (key: string) => errors[key]?.[0];
  const totalStock = stockRows.reduce(
    (n, row) => n + SIZES.reduce((m, size) => m + (Number(form.stock[`${row.key}|${size}`]) || 0), 0),
    0,
  );
  const price = Number(form.price);
  const was = Number(form.compare_at_price);

  if (loading) return <p>Loading…</p>;

  if (!categories.length) {
    return (
      <div className="ul-admin-card">
        <p>Create a category first. Every product belongs to one.</p>
        <Link href="/admin/essentials/categories" className="ul-btn ul-btn--sm">
          Go to categories
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="ul-sform">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <Link href="/admin/essentials/products" className="ul-btn ul-btn--sm ul-btn--outline">
          <i className="bi bi-arrow-left" aria-hidden="true" /> All products
        </Link>
        {slug && (
          <a href={productHref(slug)} target="_blank" rel="noopener" className="ul-btn ul-btn--sm ul-btn--outline">
            View on site <i className="bi bi-box-arrow-up-right" aria-hidden="true" />
          </a>
        )}
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="ul-admin-card">
        <div className="ul-admin-header">
          <h1>{slug ? `Edit ${form.name || "product"}` : "New product"}</h1>
        </div>

        <div className="row ul-bs-row">
          <div className="col-md-8">
            <div className="form-group">
              <label htmlFor="p-name">Name *</label>
              <input type="text" id="p-name" required maxLength={255} value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Navy Panel Kaftan" />
              {fieldError("name") && <small className="text-danger">{fieldError("name")}</small>}
            </div>
          </div>
          <div className="col-md-4">
            <div className="form-group">
              <label htmlFor="p-category">Category *</label>
              <select id="p-category" required value={form.category_id} onChange={(e) => set("category_id", e.target.value)}>
                {(["men", "women"] as const).map((g) => (
                  <optgroup key={g} label={genderLabel[g]}>
                    {categories
                      .filter((c) => c.gender === g)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {genderLabel[g]} · {c.name}
                          {c.is_active === false ? " (off)" : ""}
                        </option>
                      ))}
                  </optgroup>
                ))}
              </select>
            </div>
          </div>
          <div className="col-md-4 col-6">
            <div className="form-group">
              <label htmlFor="p-price">Price (₦) *</label>
              <input type="number" id="p-price" required min={0} step="any" value={form.price} onChange={(e) => set("price", e.target.value)} />
              {fieldError("price") && <small className="text-danger">{fieldError("price")}</small>}
            </div>
          </div>
          <div className="col-md-4 col-6">
            <div className="form-group">
              <label htmlFor="p-was">Old price (₦), when on sale</label>
              <input type="number" id="p-was" min={0} step="any" value={form.compare_at_price} onChange={(e) => set("compare_at_price", e.target.value)} placeholder="Leave empty if not on sale" />
              {fieldError("compare_at_price") && <small className="text-danger">{fieldError("compare_at_price")}</small>}
            </div>
          </div>
          <div className="col-md-4 d-flex align-items-center">
            <p className={`${styles.muted} mb-0`}>
              {price > 0 && was > price
                ? `Shown as ${naira(price)} (was ${naira(was)}, ${Math.round((1 - price / was) * 100)}% off)`
                : "Prices include VAT."}
            </p>
          </div>
          <div className="col-12">
            <div className="form-group">
              <label htmlFor="p-summary">Short summary</label>
              <input type="text" id="p-summary" maxLength={500} value={form.summary} onChange={(e) => set("summary", e.target.value)} placeholder="One or two lines under the price" />
            </div>
          </div>
        </div>

        <div className={styles.switches}>
          <label className={styles.check}>
            <input type="checkbox" checked={form.is_published} onChange={(e) => set("is_published", e.target.checked)} />
            Show on the shop
          </label>
          <label className={styles.check}>
            <input type="checkbox" checked={form.is_new} onChange={(e) => set("is_new", e.target.checked)} />
            New arrival
          </label>
          <label className={styles.check}>
            <input type="checkbox" checked={form.is_best_seller} onChange={(e) => set("is_best_seller", e.target.checked)} />
            Best seller
          </label>
        </div>
      </div>

      <div className="ul-admin-card">
        <div className="ul-admin-header">
          <h1>Photos</h1>
        </div>
        <p className={styles.sectionHint}>The first photo is the cover. Portrait photos (taller than wide) look best. Up to 12.</p>
        <div className={styles.photos}>
          {form.images.map((src, i) => (
            <div className={styles.photo} key={`${src}-${i}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={imageUrl(src)} alt={`Photo ${i + 1}`} />
              {i === 0 && <span className={styles.cover}>Cover</span>}
              <div className={styles.photoTools}>
                <span className="d-flex gap-1">
                  <button type="button" aria-label="Move left" disabled={i === 0} onClick={() => movePhoto(i, -1)}>
                    ◀
                  </button>
                  <button type="button" aria-label="Move right" disabled={i === form.images.length - 1} onClick={() => movePhoto(i, 1)}>
                    ▶
                  </button>
                </span>
                <button type="button" aria-label="Remove photo" onClick={() => set("images", form.images.filter((_, j) => j !== i))}>
                  <i className="bi bi-trash" aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}
          {uploading > 0 &&
            Array.from({ length: uploading }).map((_, i) => (
              <div className={styles.addPhoto} key={`u${i}`}>
                <span className="spinner-border spinner-border-sm" aria-hidden="true" /> Uploading…
              </div>
            ))}
          {form.images.length + uploading < 12 && (
            <label className={styles.addPhoto}>
              <i className="bi bi-image fs-4" aria-hidden="true" />
              Add photos
              <input
                type="file"
                accept="image/*"
                multiple
                hidden
                onChange={(e) => {
                  upload(e.target.files);
                  e.target.value = "";
                }}
              />
            </label>
          )}
        </div>
      </div>

      <div className="ul-admin-card">
        <div className="ul-admin-header">
          <h1>Colours</h1>
        </div>
        <p className={styles.sectionHint}>
          Each colour has its own stock below. Leave this empty if the product comes in one colour only.
        </p>
        <div className={styles.rows}>
          {form.colors.map((c, i) => (
            <div className={styles.rowSimple} key={c.key}>
              <span className="d-flex gap-2 align-items-center">
                <input type="color" aria-label="Swatch" value={c.hex} onChange={(e) => setColor(i, { hex: e.target.value })} style={{ width: 52, padding: 4, flex: "none" }} />
                <input type="text" aria-label="Colour name" placeholder="Colour name, e.g. Navy" value={c.name} maxLength={60} onChange={(e) => setColor(i, { name: e.target.value })} />
              </span>
              <button type="button" className={styles.iconBtn} aria-label="Remove colour" onClick={() => set("colors", form.colors.filter((_, j) => j !== i))}>
                <i className="bi bi-x-lg" aria-hidden="true" />
              </button>
              {(fieldError(`colors.${i}.name`) || fieldError(`colors.${i}.hex`)) && (
                <small className="text-danger" style={{ gridColumn: "1 / -1" }}>
                  {fieldError(`colors.${i}.name`) ?? fieldError(`colors.${i}.hex`)}
                </small>
              )}
            </div>
          ))}
        </div>
        {form.colors.length < 12 && (
          <button type="button" className={`ul-btn ul-btn--sm ul-btn--outline ${styles.addRow}`} onClick={() => set("colors", [...form.colors, blankColor()])}>
            <i className="bi bi-plus-lg" aria-hidden="true" /> Add colour
          </button>
        )}
      </div>

      <div className="ul-admin-card">
        <div className="ul-admin-header">
          <h1>Stock</h1>
        </div>
        <p className={styles.sectionHint}>
          How many you have of each size{namedColors.length ? " in each colour" : ""}. Leave a box empty if you don&apos;t
          make that size; put 0 when it&apos;s sold out.
        </p>
        {Object.keys(errors).some((k) => k.startsWith("variants")) && (
          <p className="text-danger small">{Object.entries(errors).find(([k]) => k.startsWith("variants"))?.[1][0]}</p>
        )}
        <div className="ul-admin-table-wrapper">
          <table className="ul-admin-table">
            <thead>
              <tr>
                <th>{namedColors.length ? "Colour" : ""}</th>
                {SIZES.map((s) => (
                  <th key={s} style={{ textAlign: "center" }}>
                    {s}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {stockRows.map((row) => (
                <tr key={row.key}>
                  <td>
                    <span className="d-inline-flex align-items-center gap-2">
                      {row.hex && <span aria-hidden="true" style={{ width: 16, height: 16, borderRadius: "50%", background: row.hex, border: "1px solid #ddd" }} />}
                      {row.label}
                    </span>
                  </td>
                  {SIZES.map((size) => {
                    const k = `${row.key}|${size}`;
                    return (
                      <td key={size} style={{ minWidth: 72 }}>
                        <input
                          type="number"
                          min={0}
                          step={1}
                          aria-label={`${row.label} ${size} stock`}
                          value={form.stock[k] ?? ""}
                          onChange={(e) => setStock(k, e.target.value)}
                          className="form-control form-control-sm text-center"
                        />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className={`${styles.muted} mt-2 mb-0`}>{totalStock} in stock in total.</p>
      </div>

      <div className="ul-admin-card">
        <div className="ul-admin-header">
          <h1>Details</h1>
        </div>
        <p className={styles.sectionHint}>Short points shown as a list on the product page, e.g. &ldquo;Soft cotton blend&rdquo;.</p>
        <div className={styles.rows}>
          {form.details.map((d, i) => (
            <div className={styles.rowSimple} key={i}>
              <input
                type="text"
                aria-label={`Detail ${i + 1}`}
                value={d}
                maxLength={200}
                onChange={(e) => set("details", form.details.map((x, j) => (j === i ? e.target.value : x)))}
              />
              <button
                type="button"
                className={styles.iconBtn}
                aria-label="Remove detail"
                onClick={() => set("details", form.details.length > 1 ? form.details.filter((_, j) => j !== i) : [""])}
              >
                <i className="bi bi-x-lg" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
        {form.details.length < 20 && (
          <button type="button" className={`ul-btn ul-btn--sm ul-btn--outline ${styles.addRow}`} onClick={() => set("details", [...form.details, ""])}>
            <i className="bi bi-plus-lg" aria-hidden="true" /> Add detail
          </button>
        )}
      </div>

      <div className={styles.stickyBar}>
        {slug && (
          <button type="button" className="ul-btn ul-btn--sm ul-btn--danger me-auto" onClick={remove}>
            Delete product
          </button>
        )}
        <button type="submit" className="ul-btn ul-btn--sm" disabled={saving || uploading > 0}>
          {saving ? "Saving…" : uploading > 0 ? "Uploading photos…" : slug ? "Save changes" : "Add product"}
        </button>
      </div>
    </form>
  );
}
