"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ApiError,
  adminVendors,
  events as eventsApi,
  type EventItem,
  type VendorStallType,
} from "@/utils/api";
import { successToast } from "@/utils/alert";
import { formatFee } from "@/utils/vendorStatus";

/**
 * The per-edition price list.
 *
 * Participation fees vary by stall, so this is where they are set. The amount
 * here is the CURRENT price — it is copied onto an application when that vendor
 * is accepted, so editing it re-prices future acceptances only and never
 * someone already quoted. The note in the UI says so, because an admin editing
 * a price mid-edition will otherwise reasonably assume the opposite.
 */
export default function StallTypesEditor({ eventSlug }: { eventSlug: string }) {
  const [event, setEvent] = useState<EventItem | null>(null);
  const [tiers, setTiers] = useState<VendorStallType[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [draft, setDraft] = useState({
    name: "",
    description: "",
    amount: "",
    capacity: "",
  });

  const load = useCallback(async () => {
    try {
      const [e, t] = await Promise.all([
        eventsApi.show(eventSlug),
        adminVendors.stallTypes.list(eventSlug),
      ]);
      setEvent(e.data);
      setTiers(t.data);
      setError(null);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "We could not load stall types."
      );
    } finally {
      setLoading(false);
    }
  }, [eventSlug]);

  // Deferred by a tick: React 19 treats a synchronous setState inside an effect
  // as a cascading render. Same shape the existing admin tables use.
  useEffect(() => {
    const id = setTimeout(load, 0);
    return () => clearTimeout(id);
  }, [load]);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);

    try {
      await adminVendors.stallTypes.create(eventSlug, {
        name: draft.name,
        description: draft.description || null,
        amount: draft.amount,
        capacity: draft.capacity === "" ? null : Number(draft.capacity),
      });
      setDraft({ name: "", description: "", amount: "", capacity: "" });
      successToast("Stall type added");
      load();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? (err.firstError() ?? err.message)
          : "We could not save that."
      );
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (tier: VendorStallType) => {
    try {
      await adminVendors.stallTypes.update(tier.id, {
        name: tier.name,
        amount: tier.amount,
        is_active: !tier.is_active,
      });
      successToast(tier.is_active ? "Stall type turned off" : "Stall type turned on");
      load();
    } catch (err) {
      setError(
        err instanceof ApiError ? (err.firstError() ?? err.message) : "That failed."
      );
    }
  };

  const remove = async (tier: VendorStallType) => {
    if (!window.confirm(`Delete "${tier.name}"?`)) return;

    try {
      await adminVendors.stallTypes.remove(tier.id);
      successToast("Stall type deleted");
      load();
    } catch (err) {
      // Deleting is blocked once applications reference the tier — the record of
      // what a vendor bought would otherwise be lost.
      setError(
        err instanceof ApiError
          ? (err.firstError() ?? err.message)
          : "That failed."
      );
    }
  };

  if (loading) return <p>Loading…</p>;

  return (
    <>
      <h1 className="ul-admin-title">Stall types</h1>
      <p className="text-muted">
        {event?.title}. Prices here apply to vendors accepted from now on —
        a vendor already quoted keeps the price they were given.
      </p>

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="ul-admin-table-wrapper">
        <table className="ul-admin-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Price</th>
              <th>Capacity</th>
              <th>Taken</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {tiers.length === 0 && (
              <tr>
                <td colSpan={6}>
                  No stall types yet. Add one before accepting vendors — the tier
                  is what sets the fee.
                </td>
              </tr>
            )}

            {tiers.map((t) => (
              <tr key={t.id}>
                <td>
                  <strong>{t.name}</strong>
                  {t.description && (
                    <div className="text-muted small">{t.description}</div>
                  )}
                </td>
                <td>{formatFee(t.amount, t.currency)}</td>
                <td>{t.capacity ?? "Unlimited"}</td>
                <td>
                  {t.occupied_count ?? 0}
                  {t.remaining !== null && t.remaining !== undefined && (
                    <span className="text-muted small"> ({t.remaining} left)</span>
                  )}
                </td>
                <td>
                  <span
                    className={`badge bg-${t.is_active ? "success" : "secondary"}`}
                  >
                    {t.is_active ? "Active" : "Off"}
                  </span>
                </td>
                <td className="text-end">
                  <button
                    type="button"
                    className="ul-btn ul-btn--sm ul-btn--outline me-2"
                    onClick={() => toggleActive(t)}
                  >
                    {t.is_active ? "Switch off" : "Switch on"}
                  </button>
                  <button
                    type="button"
                    className="ul-btn ul-btn--sm ul-btn--outline"
                    onClick={() => remove(t)}
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className="ul-admin-subtitle">Add a stall type</h2>

      <form className="row g-2 align-items-end" onSubmit={create}>
        <div className="col-md-3">
          <label className="form-label">Name</label>
          <input
            className="form-control"
            required
            placeholder="Standard Table"
            value={draft.name}
            onChange={(e) => setDraft({ ...draft, name: e.target.value })}
          />
        </div>

        <div className="col-md-3">
          <label className="form-label">Description</label>
          <input
            className="form-control"
            placeholder="What the vendor gets"
            value={draft.description}
            onChange={(e) => setDraft({ ...draft, description: e.target.value })}
          />
        </div>

        <div className="col-md-2">
          <label className="form-label">Price (NGN)</label>
          <input
            type="number"
            min={0}
            className="form-control"
            required
            value={draft.amount}
            onChange={(e) => setDraft({ ...draft, amount: e.target.value })}
          />
        </div>

        <div className="col-md-2">
          <label className="form-label">Capacity</label>
          <input
            type="number"
            min={0}
            className="form-control"
            placeholder="Unlimited"
            value={draft.capacity}
            onChange={(e) => setDraft({ ...draft, capacity: e.target.value })}
          />
        </div>

        <div className="col-md-2">
          <button type="submit" className="ul-btn ul-btn--sm" disabled={saving}>
            {saving ? "Adding…" : "Add"}
          </button>
        </div>
      </form>

      <p className="text-muted small mt-3">
        Capacity caps how many vendors can hold this stall type at once — this is
        how you keep six food stalls from becoming twenty. Expired and declined
        applications release their slot automatically.
      </p>

      <Link href="/admin/events" className="ul-btn ul-btn--sm ul-btn--outline mt-3">
        Back to events
      </Link>
    </>
  );
}
