"use client";

import { useCallback, useEffect, useState } from "react";
import { ApiError, adminEssentials, type EssentialsCategory, type EssentialsGender } from "@/utils/api";
import { genderLabel, shopHref } from "@/data/essentials";
import { errorAlert, successToast } from "@/utils/alert";
import styles from "@/components/admin/originals/originalsAdmin.module.css";

const EMPTY = { gender: "women" as EssentialsGender, name: "", is_active: true };

/** Shop categories per gender: add, rename, switch off, reorder. */
export default function CategoriesManager() {
  const [items, setItems] = useState<EssentialsCategory[]>([]);
  const [form, setForm] = useState({ ...EMPTY });
  const [editing, setEditing] = useState<EssentialsCategory | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setItems((await adminEssentials.categories.list()).data);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "We could not load categories.");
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

  const edit = (c: EssentialsCategory) => {
    setEditing(c);
    setForm({ gender: c.gender, name: c.name, is_active: c.is_active !== false });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const payload = { gender: form.gender, name: form.name.trim(), is_active: form.is_active };
    try {
      if (editing) await adminEssentials.categories.update(editing.id, payload);
      else await adminEssentials.categories.create(payload);
      successToast(editing ? "Category saved" : "Category added");
      reset();
      load();
    } catch (err) {
      setError(err instanceof ApiError ? (err.firstError() ?? err.message) : "Could not save.");
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (c: EssentialsCategory) => {
    try {
      await adminEssentials.categories.update(c.id, { gender: c.gender, name: c.name, is_active: c.is_active === false });
      successToast(c.is_active !== false ? "Category hidden" : "Category shown");
      load();
    } catch {
      errorAlert("Could not update the category", "Please try again.");
    }
  };

  /** Moves within the same gender; the whole list order is saved. */
  const move = async (c: EssentialsCategory, delta: number) => {
    const same = items.filter((x) => x.gender === c.gender);
    const i = same.findIndex((x) => x.id === c.id);
    const [item] = same.splice(i, 1);
    same.splice(i + delta, 0, item);
    const of = (g: EssentialsGender) => (g === c.gender ? same : items.filter((x) => x.gender === g));
    const next = [...of("men"), ...of("women")];
    setItems(next);
    try {
      await adminEssentials.categories.reorder(next.map((x) => x.id));
    } catch {
      errorAlert("Could not save the new order", "Please try again.");
      load();
    }
  };

  const remove = async (c: EssentialsCategory) => {
    if (!window.confirm(`Delete the category "${genderLabel[c.gender]} · ${c.name}"?`)) return;
    try {
      await adminEssentials.categories.remove(c.id);
      successToast("Category deleted");
      load();
    } catch (e) {
      errorAlert("Could not delete", e instanceof ApiError ? (e.firstError() ?? e.message) : "Please try again.");
    }
  };

  if (loading) return <p>Loading categories…</p>;

  return (
    <div className="ul-admin-card">
      <div className="ul-admin-header">
        <h1>Categories</h1>
      </div>
      <p className="ul-admin-note">
        Categories are the pills on the shop page (Kaftans, Dresses…). Each belongs to Men or Women. A hidden category
        hides its products too.
      </p>

      <form onSubmit={submit} className="ul-sform ul-admin-panel">
        <h2 className="ul-admin-subtitle mt-0">{editing ? `Edit ${editing.name}` : "Add a category"}</h2>
        <div className="row ul-bs-row align-items-end">
          <div className="col-md-3">
            <div className="form-group">
              <label htmlFor="c-gender">For *</label>
              <select id="c-gender" value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value as EssentialsGender })}>
                <option value="women">Women</option>
                <option value="men">Men</option>
              </select>
            </div>
          </div>
          <div className="col-md-6">
            <div className="form-group">
              <label htmlFor="c-name">Name *</label>
              <input type="text" id="c-name" required maxLength={120} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Kaftans" />
            </div>
          </div>
          <div className="col-md-3">
            <div className="form-group">
              <label className={styles.check}>
                <input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />
                Show on the shop
              </label>
            </div>
          </div>
        </div>

        {error && <p className="ul-admin-error">{error}</p>}

        <div className="ul-admin-panel-actions">
          <button type="submit" className="ul-btn ul-btn--sm" disabled={saving}>
            {saving ? "Saving…" : editing ? "Save category" : "Add category"}
          </button>
          {editing && (
            <button type="button" className="ul-btn ul-btn--sm ul-btn--outline" onClick={reset}>
              Cancel
            </button>
          )}
        </div>
      </form>

      {(["men", "women"] as const).map((g) => {
        const list = items.filter((c) => c.gender === g);
        return (
          <div key={g} className="mb-4">
            <h2 className="ul-admin-subtitle">{genderLabel[g]}</h2>
            <div className="ul-admin-table-wrapper">
              <table className="ul-admin-table">
                <thead>
                  <tr>
                    <th style={{ width: 44 }} />
                    <th>Category</th>
                    <th>Products</th>
                    <th>On the shop</th>
                    <th className="text-end">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {list.length === 0 && (
                    <tr>
                      <td colSpan={5}>No {genderLabel[g].toLowerCase()}&apos;s categories yet.</td>
                    </tr>
                  )}
                  {list.map((c, i) => (
                    <tr key={c.id}>
                      <td>
                        <span className={styles.reorder}>
                          <button type="button" aria-label="Move up" disabled={i === 0} onClick={() => move(c, -1)}>
                            ▲
                          </button>
                          <button type="button" aria-label="Move down" disabled={i === list.length - 1} onClick={() => move(c, 1)}>
                            ▼
                          </button>
                        </span>
                      </td>
                      <td>
                        <strong>{c.name}</strong>
                      </td>
                      <td>{c.products_count ?? 0}</td>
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
                          <a href={shopHref({ gender: c.gender, category: c.name })} target="_blank" rel="noopener" className="ul-btn ul-btn--sm ul-btn--outline" title="View on the site">
                            <i className="bi bi-box-arrow-up-right" aria-hidden="true" />
                            <span className="visually-hidden">View on the site</span>
                          </a>
                          {!c.products_count && (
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
      })}
    </div>
  );
}
