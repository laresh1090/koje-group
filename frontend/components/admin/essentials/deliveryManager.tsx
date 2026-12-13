"use client";

import { useCallback, useEffect, useState } from "react";
import { ApiError, adminEssentials } from "@/utils/api";
import { naira } from "@/data/essentials";
import { errorAlert, successToast } from "@/utils/alert";
import styles from "@/components/admin/originals/originalsAdmin.module.css";

/**
 * Delivery zones and pickup points: the choices shown at checkout. Both are
 * small lists with the same actions, so one manager handles either, driven by
 * its field list. Orders (phase 2) keep a copy of the name and fee, so editing
 * a zone never changes an order already placed.
 */

type Field = { key: string; label: string; placeholder?: string; required?: boolean; wide?: boolean; number?: boolean };
type Row = { id: number; name: string; fee: number; is_active?: boolean; [k: string]: unknown };
type Api = {
  list: () => Promise<{ data: Row[] }>;
  create: (p: never) => Promise<unknown>;
  update: (id: number, p: never) => Promise<unknown>;
  remove: (id: number) => Promise<unknown>;
  reorder: (ids: number[]) => Promise<unknown>;
};

function ListManager({ title, noun, note, fields, api, detail }: {
  title: string;
  noun: string;
  note: string;
  fields: Field[];
  api: Api;
  detail: (r: Row) => string;
}) {
  const blank = () => ({ ...Object.fromEntries(fields.map((f) => [f.key, ""])), is_active: true }) as Record<string, string | boolean>;
  const idBase = noun.replace(/\s+/g, "-");
  const [items, setItems] = useState<Row[]>([]);
  const [form, setForm] = useState(blank);
  const [editing, setEditing] = useState<Row | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setItems((await api.list()).data);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : `We could not load ${noun}s.`);
    } finally {
      setLoading(false);
    }
  }, [api, noun]);

  useEffect(() => {
    const id = setTimeout(load, 0);
    return () => clearTimeout(id);
  }, [load]);

  const reset = () => {
    setForm(blank());
    setEditing(null);
    setError(null);
  };

  const payloadOf = (src: Record<string, unknown>, active: boolean) =>
    ({
      ...Object.fromEntries(
        fields.map((f) => {
          const v = String(src[f.key] ?? "").trim();
          return [f.key, f.number ? Number(v || 0) : v || null];
        }),
      ),
      is_active: active,
    }) as never;

  const edit = (r: Row) => {
    setEditing(r);
    setForm({ ...Object.fromEntries(fields.map((f) => [f.key, String(r[f.key] ?? "")])), is_active: r.is_active !== false });
    document.getElementById(`${idBase}-form`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const body = payloadOf(form, form.is_active !== false);
      if (editing) await api.update(editing.id, body);
      else await api.create(body);
      successToast(editing ? "Saved" : "Added");
      reset();
      load();
    } catch (err) {
      setError(err instanceof ApiError ? (err.firstError() ?? err.message) : "Could not save.");
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (r: Row) => {
    try {
      await api.update(r.id, payloadOf(r, r.is_active === false));
      successToast(r.is_active !== false ? "Hidden from checkout" : "Shown at checkout");
      load();
    } catch {
      errorAlert("Could not update", "Please try again.");
    }
  };

  const move = async (index: number, delta: number) => {
    const next = [...items];
    const [item] = next.splice(index, 1);
    next.splice(index + delta, 0, item);
    setItems(next);
    try {
      await api.reorder(next.map((r) => r.id));
    } catch {
      errorAlert("Could not save the new order", "Please try again.");
      load();
    }
  };

  const remove = async (r: Row) => {
    if (!window.confirm(`Delete "${r.name}"? To stop offering it for now, switch it off instead.`)) return;
    try {
      await api.remove(r.id);
      successToast("Deleted");
      load();
    } catch (e) {
      errorAlert("Could not delete", e instanceof ApiError ? (e.firstError() ?? e.message) : "Please try again.");
    }
  };

  return (
    <div className="ul-admin-card">
      <div className="ul-admin-header">
        <h1>{title}</h1>
      </div>
      <p className="ul-admin-note">{note}</p>

      <form id={`${idBase}-form`} onSubmit={submit} className="ul-sform ul-admin-panel">
        <h2 className="ul-admin-subtitle mt-0">{editing ? `Edit ${editing.name}` : `Add a ${noun}`}</h2>
        <div className="row ul-bs-row">
          {fields.map((f) => (
            <div key={f.key} className={f.wide ? "col-md-8" : "col-md-4"}>
              <div className="form-group">
                <label htmlFor={`${idBase}-${f.key}`}>
                  {f.label}
                  {f.required && " *"}
                </label>
                <input
                  id={`${idBase}-${f.key}`}
                  type={f.number ? "number" : "text"}
                  min={f.number ? 0 : undefined}
                  step={f.number ? "any" : undefined}
                  required={f.required}
                  placeholder={f.placeholder}
                  value={String(form[f.key] ?? "")}
                  onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                />
              </div>
            </div>
          ))}
        </div>
        <label className={styles.check}>
          <input type="checkbox" checked={form.is_active !== false} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />
          Offer at checkout
        </label>

        {error && <p className="ul-admin-error">{error}</p>}

        <div className="ul-admin-panel-actions">
          <button type="submit" className="ul-btn ul-btn--sm" disabled={saving}>
            {saving ? "Saving…" : editing ? "Save" : `Add ${noun}`}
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
              <th>{title.replace(/s$/, "")}</th>
              <th>Fee</th>
              <th>At checkout</th>
              <th className="text-end">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={5}>Loading…</td>
              </tr>
            )}
            {!loading && items.length === 0 && (
              <tr>
                <td colSpan={5}>None yet. Add one above.</td>
              </tr>
            )}
            {items.map((r, i) => (
              <tr key={r.id}>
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
                  <strong>{r.name}</strong>
                  <div className={styles.muted}>{detail(r)}</div>
                </td>
                <td>{r.fee ? naira(r.fee) : "Free"}</td>
                <td>
                  <div className="form-check form-switch m-0">
                    <input
                      className="form-check-input"
                      type="checkbox"
                      role="switch"
                      aria-label={`Offer ${r.name} at checkout`}
                      checked={r.is_active !== false}
                      onChange={() => toggle(r)}
                    />
                  </div>
                </td>
                <td>
                  <div className="ul-admin-row-actions">
                    <button type="button" className="ul-btn ul-btn--sm ul-btn--outline" onClick={() => edit(r)}>
                      Edit
                    </button>
                    <button type="button" className="ul-btn ul-btn--sm ul-btn--danger" onClick={() => remove(r)}>
                      Delete
                    </button>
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

export default function DeliveryManager() {
  return (
    <>
      <ListManager
        title="Delivery Zones"
        noun="zone"
        note="The areas customers can choose at checkout, each with its own fee and delivery time."
        api={adminEssentials.deliveryZones as unknown as Api}
        fields={[
          { key: "name", label: "Zone name", placeholder: "e.g. Lagos Mainland", required: true },
          { key: "fee", label: "Fee (₦)", number: true, required: true },
          { key: "eta", label: "Delivery time", placeholder: "e.g. 1–2 working days" },
          { key: "areas", label: "Areas covered", placeholder: "e.g. Ikeja, Surulere, Yaba", wide: true },
        ]}
        detail={(r) => [r.areas, r.eta].filter(Boolean).join(" · ")}
      />
      <ListManager
        title="Pickup Points"
        noun="pickup point"
        note="Places customers can collect their order from. Usually free."
        api={adminEssentials.pickupPoints as unknown as Api}
        fields={[
          { key: "name", label: "Name", placeholder: "e.g. Koje Studio, Akowonjo", required: true },
          { key: "fee", label: "Fee (₦)", number: true, required: true },
          { key: "hours", label: "Opening hours", placeholder: "e.g. Mon–Sat, 10am–6pm" },
          { key: "address", label: "Address", required: true, wide: true },
        ]}
        detail={(r) => [r.address, r.hours].filter(Boolean).join(" · ")}
      />
    </>
  );
}
