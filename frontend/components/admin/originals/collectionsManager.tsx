"use client";

import { useCallback, useEffect, useState } from "react";
import { ApiError, admin, adminOriginals, imageUrl, type OriginalsCollection } from "@/utils/api";
import { collectionHref } from "@/data/originals";
import { errorAlert, successToast } from "@/utils/alert";
import styles from "./originalsAdmin.module.css";

const EMPTY = { name: "", tagline: "", cover: "", is_active: true };

/** Collections: add, rename, set a cover photo, switch off, reorder. */
export default function CollectionsManager() {
  const [items, setItems] = useState<OriginalsCollection[]>([]);
  const [form, setForm] = useState({ ...EMPTY });
  const [editing, setEditing] = useState<OriginalsCollection | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setItems((await adminOriginals.collections.list()).data);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "We could not load collections.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(load, 0);
    return () => clearTimeout(id);
  }, [load]);

  const reset = () => {
    setForm({ ...EMPTY });
    setEditing(null);
    setError(null);
  };

  const edit = (c: OriginalsCollection) => {
    setEditing(c);
    setForm({ name: c.name, tagline: c.tagline ?? "", cover: c.cover ?? "", is_active: c.is_active !== false });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const uploadCover = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      const res = await admin.uploadImage(file);
      setForm((f) => ({ ...f, cover: res.url }));
    } catch (e) {
      setError(e instanceof ApiError ? (e.firstError() ?? e.message) : "Upload failed.");
    } finally {
      setUploading(false);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const payload = {
      name: form.name.trim(),
      tagline: form.tagline.trim() || null,
      cover: form.cover || null,
      is_active: form.is_active,
    };
    try {
      if (editing) await adminOriginals.collections.update(editing.slug, payload);
      else await adminOriginals.collections.create(payload);
      successToast(editing ? "Collection saved" : "Collection added");
      reset();
      load();
    } catch (err) {
      setError(err instanceof ApiError ? (err.firstError() ?? err.message) : "Could not save.");
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (c: OriginalsCollection) => {
    try {
      await adminOriginals.collections.update(c.slug, {
        name: c.name,
        tagline: c.tagline,
        cover: c.cover,
        is_active: !(c.is_active !== false),
      });
      successToast(c.is_active !== false ? "Collection hidden" : "Collection shown");
      load();
    } catch {
      errorAlert("Could not update the collection", "Please try again.");
    }
  };

  const move = async (index: number, delta: number) => {
    const next = [...items];
    const [item] = next.splice(index, 1);
    next.splice(index + delta, 0, item);
    setItems(next);
    try {
      await adminOriginals.collections.reorder(next.map((c) => c.id));
    } catch {
      errorAlert("Could not save the new order", "Please try again.");
      load();
    }
  };

  const remove = async (c: OriginalsCollection) => {
    if (!window.confirm(`Delete the collection "${c.name}"?`)) return;
    try {
      await adminOriginals.collections.remove(c.slug);
      successToast("Collection deleted");
      load();
    } catch (e) {
      errorAlert("Could not delete", e instanceof ApiError ? (e.firstError() ?? e.message) : "Please try again.");
    }
  };

  if (loading) return <p>Loading collections…</p>;

  return (
    <div className="ul-admin-card">
      <div className="ul-admin-header">
        <h1>Collections</h1>
      </div>
      <p className="ul-admin-note">
        Collections group outfits on the shop and in the header menu. A hidden collection hides its outfits too.
      </p>

      <form onSubmit={submit} className="ul-sform ul-admin-panel">
        <h2 className="ul-admin-subtitle mt-0">{editing ? `Edit ${editing.name}` : "Add a collection"}</h2>
        <div className="row ul-bs-row align-items-start">
          <div className="col-md-8">
            <div className="form-group">
              <label htmlFor="c-name">Name *</label>
              <input type="text" id="c-name" required maxLength={120} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Wedding Guest" />
            </div>
            <div className="form-group">
              <label htmlFor="c-tagline">Tagline</label>
              <input type="text" id="c-tagline" maxLength={500} value={form.tagline} onChange={(e) => setForm({ ...form, tagline: e.target.value })} placeholder="One line about the collection" />
            </div>
            <label className={styles.check}>
              <input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />
              Show on the shop
            </label>
          </div>
          <div className="col-md-4">
            <div className="form-group">
              <label>Cover photo</label>
              {form.cover ? (
                <div className={styles.photo} style={{ maxWidth: 180 }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={imageUrl(form.cover) ?? ""} alt="Cover" />
                  <div className={styles.photoTools}>
                    <span />
                    <button type="button" onClick={() => setForm({ ...form, cover: "" })}>
                      Remove
                    </button>
                  </div>
                </div>
              ) : (
                <label className={styles.addPhoto} style={{ maxWidth: 180 }}>
                  {uploading ? (
                    <>
                      <span className="spinner-border spinner-border-sm" aria-hidden="true" /> Uploading…
                    </>
                  ) : (
                    <>
                      <i className="bi bi-image fs-4" aria-hidden="true" />
                      Upload cover
                    </>
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    hidden
                    disabled={uploading}
                    onChange={(e) => {
                      uploadCover(e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                </label>
              )}
              <small className={styles.muted}>Without one, the first outfit&apos;s photo is used.</small>
            </div>
          </div>
        </div>

        {error && <p className="ul-admin-error">{error}</p>}

        <div className="ul-admin-panel-actions">
          <button type="submit" className="ul-btn ul-btn--sm" disabled={saving || uploading}>
            {saving ? "Saving…" : editing ? "Save collection" : "Add collection"}
          </button>
          {editing && (
            <button type="button" className="ul-btn ul-btn--sm ul-btn--outline" onClick={reset}>
              Cancel
            </button>
          )}
        </div>
      </form>

      <div className="ul-admin-table-wrapper">
        <table className="ul-admin-table">
          <thead>
            <tr>
              <th style={{ width: 44 }} />
              <th>Collection</th>
              <th>Outfits</th>
              <th>On the shop</th>
              <th className="text-end">Actions</th>
            </tr>
          </thead>
          <tbody>
            {items.length === 0 && (
              <tr>
                <td colSpan={5}>No collections yet. Add one above.</td>
              </tr>
            )}
            {items.map((c, i) => (
              <tr key={c.id}>
                <td>
                  <span className={styles.reorder}>
                    <button type="button" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}>
                      ▲
                    </button>
                    <button type="button" aria-label="Move down" disabled={i === items.length - 1} onClick={() => move(i, 1)}>
                      ▼
                    </button>
                  </span>
                </td>
                <td>
                  <div className={styles.rowMain}>
                    {c.cover ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img className={styles.thumb} src={imageUrl(c.cover) ?? ""} alt="" />
                    ) : (
                      <span className={styles.thumb} />
                    )}
                    <div>
                      <strong>{c.name}</strong>
                      {c.tagline && <div className={styles.muted}>{c.tagline}</div>}
                    </div>
                  </div>
                </td>
                <td>{c.outfits_count ?? 0}</td>
                <td>
                  <div className="form-check form-switch m-0">
                    <input
                      className="form-check-input"
                      type="checkbox"
                      role="switch"
                      aria-label={`Show ${c.name} on the shop`}
                      checked={c.is_active !== false}
                      onChange={() => toggle(c)}
                    />
                  </div>
                </td>
                <td>
                  <div className="ul-admin-row-actions">
                    <button type="button" className="ul-btn ul-btn--sm ul-btn--outline" onClick={() => edit(c)}>
                      Edit
                    </button>
                    <a href={collectionHref(c.slug)} target="_blank" rel="noopener" className="ul-btn ul-btn--sm ul-btn--outline" title="View on the site">
                      <i className="bi bi-box-arrow-up-right" aria-hidden="true" />
                      <span className="visually-hidden">View on the site</span>
                    </a>
                    {!c.outfits_count && (
                      <button type="button" className="ul-btn ul-btn--sm ul-btn--danger" onClick={() => remove(c)}>
                        Delete
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
