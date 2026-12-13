"use client";

import { useMemo, useState } from "react";
import Link from "@/components/layout/siteLink";
import { Modal } from "react-bootstrap";
import {
  ApiError,
  events as eventsApi,
  type DonationAccount,
} from "@/utils/api";
import { successAlert } from "@/utils/alert";
import { useEventActions } from "./eventActionsContext";

type Props = {
  slug: string;
  title: string;
};

/**
 * "Support this event" — shows the bank details to transfer to, then records
 * what the donor says they sent.
 *
 * There is no payment gateway. Nothing here charges a card, and the amount is a
 * self-reported pledge, which is why the copy never calls it a payment.
 */
export default function EventSupportModal({ slug, title }: Props) {
  const { panel, close, accounts } = useEventActions();

  // Accounts are grouped by currency so the donor picks NGN or USD first, then
  // the specific account. Amount and currency always travel together.
  const currencies = useMemo(
    () => Array.from(new Set(accounts.map((a) => a.currency))),
    [accounts],
  );

  const [currency, setCurrency] = useState(currencies[0] ?? "");
  const [accountId, setAccountId] = useState<number | null>(null);
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    amount: "",
    reference: "",
    message: "",
  });
  const [status, setStatus] = useState<"idle" | "submitting">("idle");
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<number | null>(null);

  const visible = accounts.filter((a) => a.currency === currency);
  const selected =
    visible.find((a) => a.id === accountId) ?? visible[0] ?? null;

  const update =
    (field: keyof typeof form) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const copyAccount = async (account: DonationAccount) => {
    try {
      await navigator.clipboard.writeText(account.account_number);
      setCopied(account.id);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      // Clipboard access can be denied; the number is on screen to copy by hand.
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus("submitting");
    setError(null);

    try {
      await eventsApi.donate(slug, {
        name: form.name,
        email: form.email,
        phone: form.phone || undefined,
        // Currency is only meaningful alongside an amount, and the API rejects
        // an amount without one.
        pledged_amount: form.amount ? Number(form.amount) : undefined,
        currency: form.amount ? currency : undefined,
        donation_account_id: selected?.id,
        reference: form.reference || undefined,
        message: form.message || undefined,
      });

      setForm({
        name: "",
        email: "",
        phone: "",
        amount: "",
        reference: "",
        message: "",
      });
      setStatus("idle");
      close();

      await successAlert(
        "Thank you! 💛",
        `We've recorded your pledge towards ${title}. Check your email for the account details and a link to tell us a little about yourself.`,
      );
    } catch (err) {
      setError(
        err instanceof ApiError
          ? (err.firstError() ?? err.message)
          : "Something went wrong. Please try again.",
      );
      setStatus("idle");
    }
  };

  return (
    <Modal show={panel === "support"} onHide={close} centered>
      <Modal.Body className="ul-event-modal-body">
        <button
          type="button"
          className="ul-event-modal-close"
          aria-label="Close"
          onClick={close}
        >
          <i className="bi bi-x-lg" />
        </button>

        <h3 className="ul-event-modal-title">Support {title}</h3>
        <p className="ul-event-modal-subtitle">
          {accounts.length > 0
            ? "Transfer to one of the accounts below, then let us know so we can thank you properly."
            : "We'd love your support for this event."}
        </p>

        {/* The button is always shown when the admin has left donations on, so
            the modal has to cope with no account being configured yet. Say so
            plainly and give a way through, rather than showing an empty panel. */}
        {accounts.length === 0 && (
          <div className="ul-donation-empty">
            <p>
              Our donation details for this event aren&apos;t published yet.
              Please <Link href="/contact">get in touch</Link> and we&apos;ll
              share them with you directly.
            </p>
            <button type="button" className="ul-btn" onClick={close}>
              <i className="flaticon-fast-forward-double-right-arrows-symbol" />
              Close
            </button>
          </div>
        )}

        {currencies.length > 1 && (
          <div className="ul-currency-tabs">
            {currencies.map((c) => (
              <button
                key={c}
                type="button"
                className={`ul-currency-tab ${c === currency ? "active" : ""}`}
                onClick={() => {
                  setCurrency(c);
                  setAccountId(null);
                }}
              >
                {c}
              </button>
            ))}
          </div>
        )}

        {accounts.length > 0 && (
          <>
            <div className="ul-donation-accounts">
              {visible.map((account) => (
                <label
                  key={account.id}
                  className={`ul-donation-account ${
                    selected?.id === account.id ? "selected" : ""
                  }`}
                >
                  {visible.length > 1 && (
                    <input
                      type="radio"
                      name="donation-account"
                      checked={selected?.id === account.id}
                      onChange={() => setAccountId(account.id)}
                    />
                  )}
                  {/* Every value is labelled. Bank, account name and number ran
                      together as one sentence before, which is exactly the sort
                      of detail someone mistypes when transferring money. */}
                  <span className="details">
                    <span className="ul-acct-head">
                      <strong>{account.bank_name}</strong>
                      <span className={`ul-ccy ul-ccy--${account.currency.toLowerCase()}`}>
                        {account.currency}
                      </span>
                    </span>

                    <span className="ul-acct-line">
                      <span className="k">Account name</span>
                      <span className="v">{account.account_name}</span>
                    </span>

                    <span className="ul-acct-line">
                      <span className="k">Account number</span>
                      <span className="v ul-acct-num">
                        <span className="ul-mono">{account.account_number}</span>
                        <button
                          type="button"
                          className="copy"
                          onClick={() => copyAccount(account)}
                          aria-label={`Copy ${account.bank_name} account number`}
                        >
                          <i
                            className={
                              copied === account.id
                                ? "bi bi-check-lg"
                                : "bi bi-clipboard"
                            }
                          />
                          {copied === account.id ? "Copied" : "Copy"}
                        </button>
                      </span>
                    </span>

                    {account.extra_details && (
                      <span className="ul-acct-line">
                        <span className="k">SWIFT / other</span>
                        <span className="v ul-mono">{account.extra_details}</span>
                      </span>
                    )}

                    {account.instructions && (
                      <span className="ul-acct-note">{account.instructions}</span>
                    )}
                  </span>
                </label>
              ))}
            </div>

            <form onSubmit={handleSubmit} className="ul-sform">
              <div className="form-group">
                <label htmlFor="don-name">Full name *</label>
                <input
                  id="don-name"
                  type="text"
                  required
                  value={form.name}
                  onChange={update("name")}
                  placeholder="Your full name"
                />
              </div>

              <div className="form-group">
                <label htmlFor="don-email">Email address *</label>
                <input
                  id="don-email"
                  type="email"
                  required
                  value={form.email}
                  onChange={update("email")}
                  placeholder="you@example.com"
                />
              </div>

              <div className="form-group">
                <label htmlFor="don-amount">Amount you sent (optional)</label>
                <div className="ul-amount-field">
                  <span className="prefix">{currency}</span>
                  <input
                    id="don-amount"
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.amount}
                    onChange={update("amount")}
                    placeholder="0.00"
                  />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="don-reference">
                  Transfer reference (optional)
                </label>
                <input
                  id="don-reference"
                  type="text"
                  value={form.reference}
                  onChange={update("reference")}
                  placeholder="Helps us match your transfer"
                />
              </div>

              <div className="form-group">
                <label htmlFor="don-message">Message (optional)</label>
                <textarea
                  id="don-message"
                  rows={2}
                  value={form.message}
                  onChange={update("message")}
                  placeholder="Anything you'd like us to know"
                />
              </div>

              {error && (
                <p style={{ color: "var(--ttRed)", marginBottom: "0.75rem" }}>
                  {error}
                </p>
              )}

              <button
                type="submit"
                className="ul-btn"
                disabled={status === "submitting"}
                style={{ width: "100%", justifyContent: "center" }}
              >
                <i className="flaticon-fast-forward-double-right-arrows-symbol" />
                {status === "submitting" ? "Sending…" : "I've made my donation"}
              </button>
            </form>
          </>
        )}
      </Modal.Body>
    </Modal>
  );
}
