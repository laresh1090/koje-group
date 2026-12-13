"use client";

import { useEffect, useState } from "react";
import { admin, ApiError, type DonationAccount } from "@/utils/api";
import { successAlert, successToast, errorAlert } from "@/utils/alert";

const CURRENCIES = ["NGN", "USD"];

const EMPTY = {
  currency: "NGN",
  bank_name: "",
  account_name: "",
  account_number: "",
  extra_details: "",
  instructions: "",
  is_active: true,
  sort_order: 0,
};

/**
 * Manages the receiving accounts shown to donors.
 *
 * Accounts live in the database rather than config so the team can add one, or a
 * second currency, without a deploy. An account with no event_id is global and
 * is offered on every event.
 *
 * Styling note: this uses `.ul-sform`, the supporter field system. It must NOT
 * use `.ul-form`, which sets only background and border colour — no grid, no
 * label stacking, no field height — and left this screen visibly broken.
 */
export default function DonationAccountsManager() {
  const [accounts, setAccounts] = useState<DonationAccount[]>([]);
  const [form, setForm] = useState({ ...EMPTY });
  const [editingId, setEditingId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = () =>
    admin.donationAccounts
      .list()
      .then((res) => setAccounts(res.data))
      .catch(() => setError("Failed to load accounts."))
      .finally(() => setLoading(false));

  useEffect(() => {
    load();
  }, []);

  const update =
    (field: keyof typeof form) =>
    (
      e: React.ChangeEvent<
        HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
      >
    ) =>
      setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const reset = () => {
    setForm({ ...EMPTY });
    setEditingId(null);
    setError(null);
  };

  const edit = (account: DonationAccount) => {
    setEditingId(account.id);
    setForm({
      currency: account.currency,
      bank_name: account.bank_name,
      account_name: account.account_name,
      account_number: account.account_number,
      extra_details: account.extra_details ?? "",
      instructions: account.instructions ?? "",
      is_active: account.is_active,
      sort_order: account.sort_order,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);

    const payload = {
      currency: form.currency,
      bank_name: form.bank_name,
      account_name: form.account_name,
      account_number: form.account_number,
      extra_details: form.extra_details || undefined,
      instructions: form.instructions || undefined,
      is_active: form.is_active,
      sort_order: Number(form.sort_order) || 0,
    };

    try {
      if (editingId) {
        await admin.donationAccounts.update(editingId, payload);
      } else {
        await admin.donationAccounts.create(payload);
      }
      reset();
      await load();
      await successAlert("Saved", "The donation account has been saved.");
    } catch (err) {
      setError(
        err instanceof ApiError
          ? (err.firstError() ?? err.message)
          : "Could not save the account."
      );
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (account: DonationAccount) => {
    try {
    await admin.donationAccounts.update(account.id, {
      currency: account.currency,
      bank_name: account.bank_name,
      account_name: account.account_name,
      account_number: account.account_number,
      extra_details: account.extra_details ?? undefined,
      instructions: account.instructions ?? undefined,
      is_active: !account.is_active,
      sort_order: account.sort_order,
    });
    successToast(account.is_active ? "Account hidden" : "Account shown");
    await load();
    } catch {
      errorAlert("Could not update the account", "Please try again.");
    }
  };

  const remove = async (account: DonationAccount) => {
    // Donations that referenced it are kept — the FK nulls rather than cascading.
    if (
      !window.confirm(
        `Delete ${account.bank_name} — ${account.account_number}? Existing donations are kept.`
      )
    ) {
      return;
    }

    try {
      await admin.donationAccounts.remove(account.id);
      successToast("Account deleted");
      await load();
    } catch {
      errorAlert("Could not delete the account", "Please try again.");
    }
  };

  if (loading) return <p>Loading accounts…</p>;

  return (
    <div className="ul-admin-card">
      <div className="ul-admin-header">
        <h1>Donation Accounts</h1>
      </div>

      <p className="ul-admin-note">
        These are the accounts donors are asked to transfer to. An account with
        no event applies to <strong>every</strong> event; accounts attached to a
        specific event replace the global ones for that event. The
        &ldquo;Support this event&rdquo; button shows whenever donations are
        enabled — if no account is configured, the modal asks the donor to get in
        touch instead.
      </p>

      <form onSubmit={submit} className="ul-sform ul-admin-panel">
        <h2 className="ul-admin-panel-title">
          {editingId ? "Edit account" : "Add an account"}
        </h2>

        <div className="row ul-bs-row">
          <div className="col-lg-3 col-md-4">
            <div className="form-group">
              <label htmlFor="acc-currency">Currency *</label>
              <select
                id="acc-currency"
                value={form.currency}
                onChange={update("currency")}
              >
                {CURRENCIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="col-lg-5 col-md-8">
            <div className="form-group">
              <label htmlFor="acc-bank">Bank name *</label>
              <input
                id="acc-bank"
                type="text"
                required
                value={form.bank_name}
                onChange={update("bank_name")}
                placeholder="e.g. Guaranty Trust Bank"
              />
            </div>
          </div>

          <div className="col-lg-4 col-md-6">
            <div className="form-group">
              <label htmlFor="acc-number">Account number *</label>
              <input
                id="acc-number"
                type="text"
                required
                value={form.account_number}
                onChange={update("account_number")}
                placeholder="0123456789"
              />
            </div>
          </div>

          <div className="col-md-6">
            <div className="form-group">
              <label htmlFor="acc-name">Account name *</label>
              <input
                id="acc-name"
                type="text"
                required
                value={form.account_name}
                onChange={update("account_name")}
                placeholder="Koje Group Ltd"
              />
            </div>
          </div>

          <div className="col-md-6">
            <div className="form-group">
              <label htmlFor="acc-extra">SWIFT / IBAN / routing</label>
              <input
                id="acc-extra"
                type="text"
                value={form.extra_details}
                onChange={update("extra_details")}
                placeholder="Needed for international transfers"
              />
            </div>
          </div>

          <div className="col-12">
            <div className="form-group">
              <label htmlFor="acc-instructions">Instructions for donors</label>
              <textarea
                id="acc-instructions"
                rows={2}
                value={form.instructions}
                onChange={update("instructions")}
                placeholder="e.g. Please quote your full name as the transfer reference"
              />
            </div>
          </div>
        </div>

        {error && <p className="ul-admin-error">{error}</p>}

        <div className="ul-admin-panel-actions">
          <button type="submit" className="ul-btn ul-btn--sm" disabled={saving}>
            <i className="flaticon-fast-forward-double-right-arrows-symbol" />
            {saving ? "Saving…" : editingId ? "Update account" : "Add account"}
          </button>
          {editingId && (
            <button
              type="button"
              className="ul-btn ul-btn--sm ul-btn--outline"
              onClick={reset}
            >
              Cancel
            </button>
          )}
        </div>
      </form>

      {accounts.length === 0 ? (
        <div className="ul-admin-empty">
          <div className="icon">
            <i className="bi bi-bank" />
          </div>
          <h3>No donation accounts yet</h3>
          <p>
            Add one above so donors have somewhere to send money. Until then, the
            support modal will ask them to contact you directly.
          </p>
        </div>
      ) : (
        <div className="ul-admin-table-wrapper">
          <table className="ul-admin-table">
            <thead>
              <tr>
                <th>Currency</th>
                <th>Bank</th>
                <th>Account name</th>
                <th>Number</th>
                <th>Scope</th>
                <th>Status</th>
                <th className="text-end">Actions</th>
              </tr>
            </thead>
            <tbody>
              {accounts.map((a) => (
                <tr key={a.id}>
                  <td>
                    <span className={`ul-ccy ul-ccy--${a.currency.toLowerCase()}`}>
                      {a.currency}
                    </span>
                  </td>
                  <td>
                    {a.bank_name}
                    {a.extra_details && (
                      <>
                        <br />
                        <small>{a.extra_details}</small>
                      </>
                    )}
                  </td>
                  <td>{a.account_name}</td>
                  <td className="ul-mono">{a.account_number}</td>
                  <td>{a.event_id ? "This event only" : "All events"}</td>
                  <td>
                    <span
                      className={`ul-status ul-status--${
                        a.is_active ? "confirmed" : "void"
                      }`}
                    >
                      {a.is_active ? "Active" : "Retired"}
                    </span>
                  </td>
                  <td>
                    <div className="ul-admin-row-actions">
                      <button
                        type="button"
                        className="ul-btn ul-btn--sm ul-btn--outline"
                        onClick={() => edit(a)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="ul-btn ul-btn--sm ul-btn--outline"
                        onClick={() => toggleActive(a)}
                      >
                        {a.is_active ? "Retire" : "Restore"}
                      </button>
                      <button
                        type="button"
                        className="ul-btn ul-btn--sm ul-btn--danger"
                        onClick={() => remove(a)}
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
