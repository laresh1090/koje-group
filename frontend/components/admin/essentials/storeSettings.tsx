"use client";

import { useEffect, useState } from "react";
import { ApiError, adminEssentials, type EssentialsSettings } from "@/utils/api";
import { successToast } from "@/utils/alert";
import styles from "../originals/originalsAdmin.module.css";

/** Koje Essentials store settings: order alerts, low stock, unpaid orders. */
export default function StoreSettings() {
  const [settings, setSettings] = useState<EssentialsSettings | null>(null);
  const [email, setEmail] = useState("");
  const [lowStock, setLowStock] = useState("");
  const [abandonHours, setAbandonHours] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fill = (data: EssentialsSettings) => {
    setSettings(data);
    setEmail(data.orders_email ?? "");
    setLowStock(String(data.low_stock_threshold));
    setAbandonHours(String(data.abandon_after_hours));
  };

  useEffect(() => {
    const id = setTimeout(async () => {
      try {
        const { data } = await adminEssentials.settings.show();
        fill(data);
      } catch (e) {
        setError(e instanceof ApiError ? e.message : "We could not load the settings.");
      }
    }, 0);
    return () => clearTimeout(id);
  }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { data } = await adminEssentials.settings.update({
        orders_email: email.trim() || null,
        low_stock_threshold: Number(lowStock),
        abandon_after_hours: Number(abandonHours),
      });
      fill(data);
      successToast("Settings saved");
    } catch (err) {
      setError(err instanceof ApiError ? (err.firstError() ?? err.message) : "Could not save.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="ul-admin-card ul-sform">
      <div className="ul-admin-header">
        <h1>Store Settings</h1>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      {!settings && !error && <p>Loading…</p>}

      {settings && (
        <form onSubmit={save} style={{ maxWidth: 520 }}>
          <div className="form-group">
            <label htmlFor="orders-email">New order emails go to</label>
            <input
              id="orders-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={settings.orders_email_fallback ?? "orders@example.com"}
            />
            <p className={`${styles.sectionHint} mt-2`}>
              Every paid order sends an alert here.{" "}
              {settings.orders_email_fallback
                ? `Leave blank to use ${settings.orders_email_fallback}.`
                : "Leave blank and no alert is sent."}
            </p>
          </div>
          <div className="form-group">
            <label htmlFor="low-stock">Low stock alert</label>
            <input
              id="low-stock"
              type="number"
              min={0}
              max={1000}
              required
              value={lowStock}
              onChange={(e) => setLowStock(e.target.value)}
            />
            <p className={`${styles.sectionHint} mt-2`}>
              A size with this many left or fewer shows on the dashboard&apos;s low stock list.
            </p>
          </div>
          <div className="form-group">
            <label htmlFor="abandon-hours">Cancel unpaid orders after (hours)</label>
            <input
              id="abandon-hours"
              type="number"
              min={1}
              max={720}
              required
              value={abandonHours}
              onChange={(e) => setAbandonHours(e.target.value)}
            />
            <p className={`${styles.sectionHint} mt-2`}>
              Orders started but never paid are cancelled after this long. Nothing is taken from stock until payment.
            </p>
          </div>
          <button type="submit" className="ul-btn ul-btn--sm" disabled={busy}>
            {busy ? "Saving…" : "Save"}
          </button>
        </form>
      )}
    </div>
  );
}
