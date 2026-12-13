"use client";

import { Fragment, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ApiError,
  adminEssentials,
  type EssentialsCategory,
  type EssentialsDiscount,
  type EssentialsDiscountInput,
  type EssentialsRedemption,
} from "@/utils/api";
import { genderLabel, naira } from "@/data/essentials";
import { errorAlert, successToast } from "@/utils/alert";
import { formatDate } from "../originals/shared";
import styles from "../originals/originalsAdmin.module.css";

const STATE: Record<EssentialsDiscount["state"], [string, string]> = {
  live: ["Live", "success"],
  off: ["Off", "secondary"],
  scheduled: ["Starts later", "info"],
  expired: ["Expired", "dark"],
  used_up: ["Used up", "warning"],
};

const EMPTY: EssentialsDiscountInput = {
  code: "",
  description: "",
  type: "percent",
  value: null,
  min_subtotal: null,
  starts_at: null,
  ends_at: null,
  max_uses: null,
  max_uses_per_email: null,
  first_order_only: false,
  applies_to: "all",
  category_ids: [],
  is_active: true,
};

/** ISO → the value a datetime-local input wants (local time, no seconds). */
const toLocal = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const fromLocal = (v: string) => (v ? new Date(v).toISOString() : null);
const num = (v: string) => (v === "" ? null : Number(v));

/** What a code does, in one line: "10% off · men · first order only". */
const summary = (d: EssentialsDiscount, cats: EssentialsCategory[]) => {
  const what = d.type === "percent" ? `${d.value}% off` : d.type === "fixed" ? `${naira(d.value)} off` : "Free delivery";
  const on =
    d.applies_to === "all"
      ? null
      : d.applies_to === "categories"
        ? cats.filter((c) => d.category_ids.includes(c.id)).map((c) => `${genderLabel[c.gender]} · ${c.name}`).join(", ")
        : `${genderLabel[d.applies_to]}'s items`;
  return [what, on, d.min_subtotal ? `over ${naira(d.min_subtotal)}` : null, d.first_order_only ? "first order only" : null]
    .filter(Boolean)
    .join(" · ");
};

/** Koje Essentials discount codes: add, edit, switch off, and see the orders that used each. */
export default function DiscountsManager() {
  const [items, setItems] = useState<EssentialsDiscount[]>([]);
  const [cats, setCats] = useState<EssentialsCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<EssentialsDiscountInput>(EMPTY);
  const [editing, setEditing] = useState<EssentialsDiscount | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const [orders, setOrders] = useState<EssentialsRedemption[] | null>(null);

  const load = useCallback(async () => {
    try {
      const [d, c] = await Promise.all([adminEssentials.discounts.list(), adminEssentials.categories.list()]);
      setItems(d.data);
      setCats(c.data);
    } catch {
      errorAlert("Could not load discount codes", "Please refresh the page.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(load, 0);
    return () => clearTimeout(id);
  }, [load]);

  const reset = () => {
    setEditing(null);
    setForm(EMPTY);
    setError(null);
  };

  const edit = (d: EssentialsDiscount) => {
    setEditing(d);
    setForm({ ...d, description: d.description ?? "" });
    setError(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const body = { ...form, description: form.description?.trim() || null };
      if (editing) await adminEssentials.discounts.update(editing.id, body);
      else await adminEssentials.discounts.create(body);
      successToast(editing ? "Code saved" : "Code added");
      reset();
      load();
    } catch (x) {
      setError(x instanceof ApiError ? (x.firstError() ?? x.message) : "Could not save.");
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (d: EssentialsDiscount) => {
    try {
      const res = await adminEssentials.discounts.setActive(d.id, !d.is_active);
      setItems((all) => all.map((x) => (x.id === d.id ? res.data : x)));
      successToast(res.data.is_active ? "Code switched on" : "Code switched off");
    } catch {
      errorAlert("Could not update the code", "Please try again.");
    }
  };

  const remove = async (d: EssentialsDiscount) => {
    if (!window.confirm(`Delete the code ${d.code}?`)) return;
    try {
      await adminEssentials.discounts.remove(d.id);
      successToast("Code deleted");
      load();
    } catch (x) {
      errorAlert("Could not delete", x instanceof ApiError ? (x.firstError() ?? x.message) : "Please try again.");
    }
  };

  const showOrders = async (d: EssentialsDiscount) => {
    if (open === d.id) return setOpen(null);
    setOpen(d.id);
    setOrders(null);
    try {
      setOrders((await adminEssentials.discounts.redemptions(d.id)).data);
    } catch {
      setOrders([]);
    }
  };

  const f = <K extends keyof EssentialsDiscountInput>(k: K, v: EssentialsDiscountInput[K]) => setForm((x) => ({ ...x, [k]: v }));

  if (loading) return <p>Loading discount codes…</p>;

  return (
    <div className="ul-admin-card">
      <div className="ul-admin-header">
        <h1>Discount Codes</h1>
      </div>
      <p className="ul-admin-note">
        Customers type these at checkout. A code counts as used only once the order is paid, and a cancelled or refunded
        order gives it back. Codes apply to sale prices too, and never take a total below ₦0.
      </p>

      <form onSubmit={submit} className="ul-sform ul-admin-panel">
        <h2 className="ul-admin-subtitle mt-0">{editing ? `Edit ${editing.code}` : "Add a code"}</h2>
        <div className="row ul-bs-row">
          <div className="col-md-4">
            <div className="form-group">
              <label htmlFor="d-code">Code *</label>
              <input
                id="d-code"
                type="text"
                required
                maxLength={40}
                value={form.code}
                onChange={(e) => f("code", e.target.value.toUpperCase().replace(/\s/g, ""))}
                placeholder="e.g. XMAS25"
              />
            </div>
          </div>
          <div className="col-md-4">
            <div className="form-group">
              <label htmlFor="d-type">Gives *</label>
              <select id="d-type" value={form.type} onChange={(e) => f("type", e.target.value as EssentialsDiscountInput["type"])}>
                <option value="percent">Percent off</option>
                <option value="fixed">Naira off</option>
                <option value="free_delivery">Free delivery</option>
              </select>
            </div>
          </div>
          {form.type !== "free_delivery" && (
            <div className="col-md-4">
              <div className="form-group">
                <label htmlFor="d-value">{form.type === "percent" ? "Percent *" : "Amount (₦) *"}</label>
                <input
                  id="d-value"
                  type="number"
                  min={0}
                  max={form.type === "percent" ? 100 : undefined}
                  required
                  value={form.value ?? ""}
                  onChange={(e) => f("value", num(e.target.value))}
                />
              </div>
            </div>
          )}

          <div className="col-md-4">
            <div className="form-group">
              <label htmlFor="d-applies">Works on</label>
              <select id="d-applies" value={form.applies_to} onChange={(e) => f("applies_to", e.target.value as EssentialsDiscountInput["applies_to"])}>
                <option value="all">Everything</option>
                <option value="men">Men&apos;s items</option>
                <option value="women">Women&apos;s items</option>
                <option value="categories">Chosen categories</option>
              </select>
            </div>
          </div>
          <div className="col-md-4">
            <div className="form-group">
              <label htmlFor="d-min">Minimum spend (₦)</label>
              <input id="d-min" type="number" min={0} value={form.min_subtotal ?? ""} onChange={(e) => f("min_subtotal", num(e.target.value))} placeholder="None" />
            </div>
          </div>
          <div className="col-md-4">
            <div className="form-group">
              <label htmlFor="d-desc">Note for staff</label>
              <input id="d-desc" type="text" maxLength={255} value={form.description ?? ""} onChange={(e) => f("description", e.target.value)} placeholder="e.g. Instagram giveaway" />
            </div>
          </div>

          {form.applies_to === "categories" && (
            <div className="col-12">
              <div className="form-group">
                <label>Categories *</label>
                <div className="d-flex flex-wrap gap-3">
                  {cats.map((c) => (
                    <label key={c.id} className={styles.check}>
                      <input
                        type="checkbox"
                        checked={form.category_ids.includes(c.id)}
                        onChange={(e) =>
                          f("category_ids", e.target.checked ? [...form.category_ids, c.id] : form.category_ids.filter((x) => x !== c.id))
                        }
                      />
                      {genderLabel[c.gender]} · {c.name}
                    </label>
                  ))}
                </div>
              </div>
            </div>
          )}

          <div className="col-md-3">
            <div className="form-group">
              <label htmlFor="d-start">Starts</label>
              <input id="d-start" type="datetime-local" className="form-control" value={toLocal(form.starts_at)} onChange={(e) => f("starts_at", fromLocal(e.target.value))} />
            </div>
          </div>
          <div className="col-md-3">
            <div className="form-group">
              <label htmlFor="d-end">Ends</label>
              <input id="d-end" type="datetime-local" className="form-control" value={toLocal(form.ends_at)} onChange={(e) => f("ends_at", fromLocal(e.target.value))} />
            </div>
          </div>
          <div className="col-md-3">
            <div className="form-group">
              <label htmlFor="d-max">Total uses allowed</label>
              <input id="d-max" type="number" min={1} value={form.max_uses ?? ""} onChange={(e) => f("max_uses", num(e.target.value))} placeholder="No limit" />
            </div>
          </div>
          <div className="col-md-3">
            <div className="form-group">
              <label htmlFor="d-per">Uses per customer</label>
              <input
                id="d-per"
                type="number"
                min={1}
                value={form.max_uses_per_email ?? ""}
                onChange={(e) => f("max_uses_per_email", num(e.target.value))}
                placeholder="No limit"
              />
            </div>
          </div>

          <div className="col-12">
            <div className="d-flex flex-wrap gap-4">
              <label className={styles.check}>
                <input type="checkbox" checked={form.first_order_only} onChange={(e) => f("first_order_only", e.target.checked)} />
                First order only (the email has never paid for an order)
              </label>
              <label className={styles.check}>
                <input type="checkbox" checked={form.is_active} onChange={(e) => f("is_active", e.target.checked)} />
                Switched on
              </label>
            </div>
          </div>
        </div>

        {error && <p className="ul-admin-error">{error}</p>}

        <div className="ul-admin-panel-actions">
          <button type="submit" className="ul-btn ul-btn--sm" disabled={saving}>
            {saving ? "Saving…" : editing ? "Save code" : "Add code"}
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
              <th>Code</th>
              <th>Gives</th>
              <th>Dates</th>
              <th>Used</th>
              <th>Status</th>
              <th>On</th>
              <th className="text-end">Actions</th>
            </tr>
          </thead>
          <tbody>
            {items.length === 0 && (
              <tr>
                <td colSpan={7}>No codes yet. Add one above.</td>
              </tr>
            )}
            {items.map((d) => (
              <Fragment key={d.id}>
                <tr>
                  <td>
                    <strong>{d.code}</strong>
                    {d.description && <div className={styles.muted}>{d.description}</div>}
                  </td>
                  <td>{summary(d, cats)}</td>
                  <td className={styles.muted}>
                    {d.starts_at || d.ends_at ? `${d.starts_at ? formatDate(d.starts_at) : "Now"} → ${d.ends_at ? formatDate(d.ends_at) : "no end"}` : "Always"}
                  </td>
                  <td>
                    {d.uses}
                    {d.max_uses ? ` / ${d.max_uses}` : ""}
                    {d.discounted > 0 && <div className={styles.muted}>{naira(d.discounted)} off</div>}
                  </td>
                  <td>
                    <span className={`badge bg-${STATE[d.state][1]}`}>{STATE[d.state][0]}</span>
                  </td>
                  <td>
                    <div className="form-check form-switch m-0">
                      <input
                        className="form-check-input"
                        type="checkbox"
                        role="switch"
                        aria-label={`Switch ${d.code} ${d.is_active ? "off" : "on"}`}
                        checked={d.is_active}
                        onChange={() => toggle(d)}
                      />
                    </div>
                  </td>
                  <td className="text-end text-nowrap">
                    <button type="button" className="ul-btn ul-btn--sm ul-btn--outline me-1" onClick={() => showOrders(d)} disabled={!d.uses}>
                      Orders
                    </button>
                    <button type="button" className="ul-btn ul-btn--sm ul-btn--outline me-1" onClick={() => edit(d)}>
                      Edit
                    </button>
                    <button type="button" className="ul-btn ul-btn--sm ul-btn--danger" onClick={() => remove(d)} disabled={d.uses > 0}>
                      Delete
                    </button>
                  </td>
                </tr>
                {open === d.id && (
                  <tr>
                    <td colSpan={7}>
                      {!orders ? (
                        "Loading…"
                      ) : orders.length === 0 ? (
                        "No paid orders have used this code."
                      ) : (
                        <ul className="list-unstyled mb-0">
                          {orders.map((r) => (
                            <li key={r.id} className="py-1">
                              {r.order ? (
                                <Link href={`/admin/essentials/orders/${r.order.reference}`} className={styles.rowLink}>
                                  {r.order.reference}
                                </Link>
                              ) : (
                                "Deleted order"
                              )}{" "}
                              · {r.order?.name ?? r.email} · {naira(r.amount)} off · {formatDate(r.at, true)}
                              {r.order && <span className={styles.muted}> · {r.order.status_label}</span>}
                            </li>
                          ))}
                        </ul>
                      )}
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
