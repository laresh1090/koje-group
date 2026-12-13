"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ApiError,
  admin,
  adminOriginals,
  imageUrl,
  type OriginalsCollection,
  type OriginalsGender,
  type OriginalsOutfit,
} from "@/utils/api";
import { genderLabel, naira, outfitHref } from "@/data/originals";
import { successToast } from "@/utils/alert";
import styles from "./originalsAdmin.module.css";

type FabricRow = { key: string; id?: number; name: string; note: string; price: string; is_active: boolean };

type Form = {
  collection_id: string;
  name: string;
  gender: OriginalsGender;
  summary: string;
  description: string;
  lead_time: string;
  details: string[];
  images: string[];
  fabrics: FabricRow[];
  is_featured: boolean;
  is_published: boolean;
};

let rowKey = 0;
const newKey = () => `r${++rowKey}`;

const blankFabric = (): FabricRow => ({ key: newKey(), name: "", note: "", price: "", is_active: true });

const EMPTY: Form = {
  collection_id: "",
  name: "",
  gender: "women",
  summary: "",
  description: "",
  lead_time: "2–3 weeks",
  details: [""],
  images: [],
  fabrics: [blankFabric()],
  is_featured: false,
  is_published: true,
};

const fromOutfit = (o: OriginalsOutfit, collections: OriginalsCollection[]): Form => ({
  collection_id: String(collections.find((c) => c.slug === o.collection)?.id ?? ""),
  name: o.name,
  gender: o.gender,
  summary: o.summary ?? "",
  description: o.description ?? "",
  lead_time: o.lead_time ?? "",
  details: o.details.length ? o.details : [""],
  images: o.images,
  fabrics: o.fabrics.map((f) => ({
    key: newKey(),
    id: f.id,
    name: f.name,
    note: f.note ?? "",
    price: String(f.price),
    is_active: f.is_active !== false,
  })),
  is_featured: o.is_featured,
  is_published: o.is_published !== false,
});

/**
 * Add or edit an outfit: details, photos and fabrics (each with its own
 * price), saved together. `slug` absent means a new outfit.
 */
export default function OutfitEditor({ slug }: { slug?: string }) {
  const router = useRouter();
  const [collections, setCollections] = useState<OriginalsCollection[]>([]);
  const [form, setForm] = useState<Form>(EMPTY);
  const [ordersCount, setOrdersCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string[]>>({});

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const cols = (await adminOriginals.collections.list()).data;
        if (!active) return;
        setCollections(cols);
        if (slug) {
          const o = (await adminOriginals.outfits.show(slug)).data;
          if (!active) return;
          setForm(fromOutfit(o, cols));
          setOrdersCount(o.orders_count ?? 0);
        } else {
          setForm((f) => ({ ...f, collection_id: String(cols[0]?.id ?? "") }));
        }
      } catch (e) {
        if (active) setError(e instanceof ApiError ? e.message : "We could not load this outfit.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [slug]);

  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => ({ ...f, [key]: value }));

  const setFabric = (i: number, change: Partial<FabricRow>) =>
    setForm((f) => ({ ...f, fabrics: f.fabrics.map((row, j) => (j === i ? { ...row, ...change } : row)) }));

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

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setErrors({});

    const payload = {
      collection_id: Number(form.collection_id),
      name: form.name.trim(),
      gender: form.gender,
      summary: form.summary.trim() || null,
      description: form.description.trim() || null,
      lead_time: form.lead_time.trim() || null,
      details: form.details.map((d) => d.trim()).filter(Boolean),
      images: form.images,
      is_featured: form.is_featured,
      is_published: form.is_published,
      fabrics: form.fabrics
        .filter((f) => f.name.trim() || f.price.trim())
        .map((f) => ({
          ...(f.id ? { id: f.id } : {}),
          name: f.name.trim(),
          note: f.note.trim() || null,
          price: Number(f.price),
          is_active: f.is_active,
        })),
    };

    try {
      const res = slug
        ? await adminOriginals.outfits.update(slug, payload)
        : await adminOriginals.outfits.create(payload);
      successToast(slug ? "Outfit saved" : "Outfit added");
      if (!slug || res.data.slug !== slug) {
        router.replace(`/admin/originals/outfits/${res.data.slug}`);
      } else {
        setForm(fromOutfit(res.data, collections));
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setErrors(err.errors ?? {});
        setError(err.firstError() ?? err.message);
      } else {
        setError("Could not save the outfit.");
      }
      window.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!slug || !window.confirm(`Delete "${form.name}"? This cannot be undone.`)) return;
    try {
      await adminOriginals.outfits.remove(slug);
      successToast("Outfit deleted");
      router.replace("/admin/originals/outfits");
    } catch (e) {
      setError(e instanceof ApiError ? (e.firstError() ?? e.message) : "Could not delete.");
    }
  };

  const fieldError = (key: string) => errors[key]?.[0];

  const livePrices = form.fabrics.filter((f) => f.is_active && Number(f.price) > 0).map((f) => Number(f.price));
  const fromPrice = livePrices.length ? Math.min(...livePrices) : null;

  if (loading) return <p>Loading…</p>;

  if (!collections.length) {
    return (
      <div className="ul-admin-card">
        <p>Create a collection first. Every outfit belongs to one.</p>
        <Link href="/admin/originals/collections" className="ul-btn ul-btn--sm">
          Go to collections
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="ul-sform">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <Link href="/admin/originals/outfits" className="ul-btn ul-btn--sm ul-btn--outline">
          <i className="bi bi-arrow-left" aria-hidden="true" /> All outfits
        </Link>
        {slug && (
          <a href={outfitHref(slug)} target="_blank" rel="noopener" className="ul-btn ul-btn--sm ul-btn--outline">
            View on site <i className="bi bi-box-arrow-up-right" aria-hidden="true" />
          </a>
        )}
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="ul-admin-card">
        <div className="ul-admin-header">
          <h1>{slug ? `Edit ${form.name || "outfit"}` : "New outfit"}</h1>
        </div>

        <div className="row ul-bs-row">
          <div className="col-md-6">
            <div className="form-group">
              <label htmlFor="o-name">Name *</label>
              <input type="text" id="o-name" required maxLength={255} value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Midnight Senator" />
              {fieldError("name") && <small className="text-danger">{fieldError("name")}</small>}
            </div>
          </div>
          <div className="col-md-3 col-6">
            <div className="form-group">
              <label htmlFor="o-collection">Collection *</label>
              <select id="o-collection" required value={form.collection_id} onChange={(e) => set("collection_id", e.target.value)}>
                {collections.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="col-md-3 col-6">
            <div className="form-group">
              <label htmlFor="o-gender">For *</label>
              <select id="o-gender" value={form.gender} onChange={(e) => set("gender", e.target.value as OriginalsGender)}>
                {(Object.keys(genderLabel) as OriginalsGender[]).map((g) => (
                  <option key={g} value={g}>
                    {genderLabel[g]}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="col-md-8">
            <div className="form-group">
              <label htmlFor="o-summary">Short summary</label>
              <input type="text" id="o-summary" maxLength={500} value={form.summary} onChange={(e) => set("summary", e.target.value)} placeholder="One line shown on the outfit card" />
            </div>
          </div>
          <div className="col-md-4">
            <div className="form-group">
              <label htmlFor="o-lead">Ready in</label>
              <input type="text" id="o-lead" maxLength={60} value={form.lead_time} onChange={(e) => set("lead_time", e.target.value)} placeholder="e.g. 2–3 weeks" />
            </div>
          </div>
          <div className="col-12">
            <div className="form-group">
              <label htmlFor="o-desc">Description</label>
              <textarea id="o-desc" rows={4} maxLength={5000} value={form.description} onChange={(e) => set("description", e.target.value)} />
            </div>
          </div>
        </div>

        <div className={styles.switches}>
          <label className={styles.check}>
            <input type="checkbox" checked={form.is_published} onChange={(e) => set("is_published", e.target.checked)} />
            Show on the shop
          </label>
          <label className={styles.check}>
            <input type="checkbox" checked={form.is_featured} onChange={(e) => set("is_featured", e.target.checked)} />
            Feature on the Originals home page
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
              <img src={imageUrl(src) ?? ""} alt={`Photo ${i + 1}`} />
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
                <button
                  type="button"
                  aria-label="Remove photo"
                  onClick={() => set("images", form.images.filter((_, j) => j !== i))}
                >
                  <i className="bi bi-trash" aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}
          {uploading > 0 &&
            Array.from({ length: uploading }).map((_, i) => (
              <div className={`${styles.addPhoto}`} key={`u${i}`}>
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
          <h1>Fabrics &amp; prices</h1>
        </div>
        <p className={styles.sectionHint}>
          The price is for the finished outfit in that fabric. Untick &ldquo;Available&rdquo; to stop offering a fabric
          without losing it from past orders.
        </p>
        {fieldError("fabrics") && <p className="text-danger small">{fieldError("fabrics")}</p>}
        <div className={styles.rows}>
          {form.fabrics.map((f, i) => (
            <div className={styles.row} key={f.key}>
              <input type="text" aria-label="Fabric name" placeholder="Fabric, e.g. Italian wool" value={f.name} onChange={(e) => setFabric(i, { name: e.target.value })} maxLength={120} />
              <input type="text" aria-label="Fabric note" placeholder="Note (optional), e.g. Breathable, good for hot days" value={f.note} onChange={(e) => setFabric(i, { note: e.target.value })} maxLength={255} />
              <input aria-label="Price in naira" type="number" min={0} step="any" placeholder="Price ₦" value={f.price} onChange={(e) => setFabric(i, { price: e.target.value })} />
              <label className={styles.check}>
                <input type="checkbox" checked={f.is_active} onChange={(e) => setFabric(i, { is_active: e.target.checked })} />
                Available
              </label>
              <button
                type="button"
                className={styles.iconBtn}
                aria-label="Remove fabric"
                disabled={form.fabrics.length === 1}
                onClick={() => set("fabrics", form.fabrics.filter((_, j) => j !== i))}
              >
                <i className="bi bi-x-lg" aria-hidden="true" />
              </button>
              {(fieldError(`fabrics.${i}.name`) || fieldError(`fabrics.${i}.price`)) && (
                <small className="text-danger" style={{ gridColumn: "1 / -1" }}>
                  {fieldError(`fabrics.${i}.name`) ?? fieldError(`fabrics.${i}.price`)}
                </small>
              )}
            </div>
          ))}
        </div>
        <button
          type="button"
          className={`ul-btn ul-btn--sm ul-btn--outline ${styles.addRow}`}
          onClick={() => set("fabrics", [...form.fabrics, blankFabric()])}
        >
          <i className="bi bi-plus-lg" aria-hidden="true" /> Add fabric
        </button>
        {fromPrice !== null && (
          <p className={`${styles.muted} mt-2 mb-0`}>Shown on the shop as &ldquo;From {naira(fromPrice)}&rdquo;</p>
        )}
      </div>

      <div className="ul-admin-card">
        <div className="ul-admin-header">
          <h1>Details</h1>
        </div>
        <p className={styles.sectionHint}>Short points shown as a list on the outfit page, e.g. &ldquo;Hand-finished embroidery&rdquo;.</p>
        <div className={styles.rows}>
          {form.details.map((d, i) => (
            <div className={styles.rowSimple} key={i}>
              <input type="text"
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
          <button
            type="button"
            className={`ul-btn ul-btn--sm ul-btn--outline ${styles.addRow}`}
            onClick={() => set("details", [...form.details, ""])}
          >
            <i className="bi bi-plus-lg" aria-hidden="true" /> Add detail
          </button>
        )}
      </div>

      <div className={styles.stickyBar}>
        {slug && ordersCount === 0 && (
          <button type="button" className="ul-btn ul-btn--sm ul-btn--danger me-auto" onClick={remove}>
            Delete outfit
          </button>
        )}
        {slug && ordersCount > 0 && (
          <span className={`${styles.muted} me-auto`}>
            {ordersCount} order{ordersCount === 1 ? "" : "s"}. To remove it from the shop, untick &ldquo;Show on the shop&rdquo;.
          </span>
        )}
        <button type="submit" className="ul-btn ul-btn--sm" disabled={saving || uploading > 0}>
          {saving ? "Saving…" : uploading > 0 ? "Uploading photos…" : slug ? "Save changes" : "Add outfit"}
        </button>
      </div>
    </form>
  );
}
