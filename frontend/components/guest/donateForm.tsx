"use client";

import { useEffect, useState } from "react";
import {
  ApiError,
  events as eventsApi,
  type DonationAccount,
  type EventItem,
} from "@/utils/api";
import { successToast } from "@/utils/alert";

/* Suggested amounts, abbreviated so five of them fit across a phone screen —
   "₦2,500,000" five times does not. The full figure travels in aria-label and
   lands in the amount field itself.

   The label is built from the value rather than written out, so the two can
   never disagree, and the symbol comes from the currency the API reports
   rather than being hardcoded alongside it. */
const PRESET_VALUES = [100_000, 500_000, 1_000_000, 2_500_000, 5_000_000];

const SYMBOLS: Record<string, string> = {
  NGN: "₦",
  USD: "$",
  GBP: "£",
  EUR: "€",
};

const abbreviate = (value: number, symbol: string) => {
  if (value >= 1_000_000) {
    const m = value / 1_000_000;
    return `${symbol}${Number.isInteger(m) ? m : m.toFixed(1)}m`;
  }
  return `${symbol}${value / 1000}k`;
};

/** Bank accounts donors can transfer to directly, with a copy button. */
function TransferAccounts({ accounts }: { accounts: DonationAccount[] }) {
  const copy = async (number: string) => {
    try {
      await navigator.clipboard.writeText(number);
      successToast("Account number copied");
    } catch {
      /* Clipboard blocked — the number is on screen to copy by hand. */
    }
  };

  return (
    <div className="koje-donate-transfer">
      <h3 className="koje-donate-transfer-title">
        <i className="bi bi-bank" aria-hidden="true" /> Pay by bank transfer
      </h3>
      <p className="koje-donate-field-hint">
        Prefer to transfer? Send your gift to the account below.
      </p>
      {accounts.map((a) => (
        <div key={a.id} className="koje-donate-account">
          <dl>
            <div>
              <dt>Bank</dt>
              <dd>{a.bank_name}</dd>
            </div>
            <div>
              <dt>Account name</dt>
              <dd>{a.account_name}</dd>
            </div>
            <div>
              <dt>Account number</dt>
              <dd className="koje-donate-account-number">{a.account_number}</dd>
            </div>
            {a.extra_details && (
              <div>
                <dt>Other details</dt>
                <dd>{a.extra_details}</dd>
              </div>
            )}
          </dl>
          <button
            type="button"
            className="ul-btn ul-btn--sm ul-btn--outline"
            onClick={() => copy(a.account_number)}
          >
            <i className="bi bi-copy" aria-hidden="true" /> Copy number
          </button>
          {a.instructions && (
            <p className="koje-donate-field-hint">{a.instructions}</p>
          )}
        </div>
      ))}
    </div>
  );
}

/**
 * Giving to Koje Group, optionally against one edition.
 *
 * Three fields and a button. The donor does not choose how to pay here —
 * Paystack's own checkout offers card, bank transfer and USSD, and confirms
 * every one of them automatically. Asking first would be a choice the next
 * screen asks again, and the bank-transfer option there is tracked for us,
 * unlike a transfer to our own account which somebody has to match by hand.
 *
 * Nothing on this page decides that a donation succeeded. The gift is created
 * server-side as pledged and only becomes confirmed once the payment verifies
 * — see DonationPaymentService, rule 1.
 */
export default function DonateForm() {
  /** Whether the site can take payments at all, as reported by the API. */
  const [gateway, setGateway] = useState<boolean | null>(null);
  /** Accounts a donor can transfer to directly. */
  const [accounts, setAccounts] = useState<DonationAccount[]>([]);
  /** Which way to give: Paystack checkout or a direct bank transfer. */
  const [method, setMethod] = useState<"paystack" | "transfer">("paystack");
  const [openEvents, setOpenEvents] = useState<EventItem[]>([]);
  const [eventSlug, setEventSlug] = useState("");

  const [form, setForm] = useState({ name: "", email: "", amount: "" });
  const [status, setStatus] = useState<"idle" | "submitting">("idle");
  const [error, setError] = useState<string | null>(null);

  /* The gateway's own currency. Asking the API rather than hardcoding it means
     a switch to another provider or currency does not need this file edited. */
  const [currency, setCurrency] = useState("NGN");

  useEffect(() => {
    let active = true;

    eventsApi
      .donationAccounts()
      .then((res) => {
        if (!active) return;
        setGateway(res.meta?.gateway_enabled ?? false);
        setAccounts(res.data ?? []);
        setCurrency(res.meta?.gateway_currency ?? "NGN");
      })
      .catch(() => {
        if (active) setGateway(false);
      });

    return () => {
      active = false;
    };
  }, []);

  /* Upcoming events for the optional picker, loaded separately so a failure
     here only costs the dropdown — the donor can still give to Koje Group
     generally, which is the more common gift anyway. */
  useEffect(() => {
    let active = true;

    eventsApi
      .list({ upcoming: true })
      .then((res) => {
        /* Only editions actually taking donations. The API rejects a gift to an
           event with donations off, so listing one would fail on submit after
           the donor had filled the form in. */
        if (active) setOpenEvents(res.data.filter((e) => e.donations_enabled));
      })
      .catch(() => {
        if (active) setOpenEvents([]);
      });

    return () => {
      active = false;
    };
  }, []);

  const update =
    (field: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
      setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus("submitting");
    setError(null);

    try {
      const { data } = await eventsApi.donatePay({
        name: form.name,
        email: form.email,
        amount: Number(form.amount),
        currency,
        event_slug: eventSlug || undefined,
      });

      // Hand off to Paystack. Deliberately not resetting the form first: if
      // the redirect fails, what they typed is still there.
      window.location.href = data.authorization_url;
    } catch (err) {
      setError(
        err instanceof ApiError
          ? (err.firstError() ?? err.message)
          : "Something went wrong. Please try again.",
      );
      setStatus("idle");
    }
  };

  // Nothing loaded yet. A blank panel rather than a form that might be about
  // to say payments are unavailable.
  if (gateway === null) {
    return (
      <div className="koje-donate-panel koje-donate-loading">Loading…</div>
    );
  }

  const symbol = SYMBOLS[currency] ?? currency;
  const amount = Number(form.amount);
  const valid = form.name.trim() && form.email.trim() && amount >= 100;

  return (
    <div className="koje-donate-panel">
      <div className="koje-donate-tabs" role="tablist" aria-label="How to give">
        <button
          type="button"
          role="tab"
          aria-selected={method === "paystack"}
          className={`koje-donate-tab${method === "paystack" ? " is-active" : ""}`}
          onClick={() => setMethod("paystack")}
        >
          <i className="bi bi-credit-card" aria-hidden="true" /> Paystack
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={method === "transfer"}
          className={`koje-donate-tab${method === "transfer" ? " is-active" : ""}`}
          onClick={() => setMethod("transfer")}
        >
          <i className="bi bi-bank" aria-hidden="true" /> Bank transfer
        </button>
      </div>

      {method === "transfer" ? (
        accounts.length > 0 ? (
          <TransferAccounts accounts={accounts} />
        ) : (
          <p className="koje-donate-empty">
            No bank account has been added yet.
          </p>
        )
      ) : (
        <form onSubmit={handleSubmit} className="ul-sform">
          <h2 className="koje-donate-form-title">Make a donation</h2>
          <p className="koje-donate-form-hint">
            Card, bank transfer or USSD — you choose on the next screen.
          </p>

          {/* Only offered when there is something to give to. With no upcoming
            events this would be a dropdown of one dead option. */}
          {openEvents.length > 0 && (
            <div className="form-group">
              <label htmlFor="gdon-event">Where should this go?</label>
              <select
                id="gdon-event"
                value={eventSlug}
                onChange={(e) => setEventSlug(e.target.value)}
              >
                <option value="">Wherever it is needed most</option>
                {openEvents.map((event) => (
                  <option key={event.slug} value={event.slug}>
                    {event.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="form-group">
            <label htmlFor="gdon-amount">Amount *</label>
            <div className="ul-amount-field">
              <span className="prefix">{currency}</span>
              <input
                id="gdon-amount"
                type="number"
                min="100"
                step="50"
                required
                inputMode="numeric"
                value={form.amount}
                onChange={update("amount")}
                placeholder="0"
              />
            </div>
            {/* Shortcuts, not a menu — the field above stays editable and any
              amount from ₦100 up is accepted. Abbreviated because "₦2,500,000"
              five times across a phone screen does not fit, and the full
              figure is announced to screen readers via aria-label. */}
            <div className="koje-donate-presets">
              {PRESET_VALUES.map((value) => (
                <button
                  key={value}
                  type="button"
                  className={`koje-donate-preset${
                    Number(form.amount) === value ? " is-active" : ""
                  }`}
                  aria-label={`${currency} ${value.toLocaleString()}`}
                  onClick={() =>
                    setForm((prev) => ({ ...prev, amount: String(value) }))
                  }
                >
                  {abbreviate(value, symbol)}
                </button>
              ))}
            </div>
            <p className="koje-donate-field-hint">
              Suggestions only — give any amount you like.
            </p>
          </div>

          <div className="form-group">
            <label htmlFor="gdon-name">Full name *</label>
            <input
              id="gdon-name"
              type="text"
              required
              value={form.name}
              onChange={update("name")}
              placeholder="Your full name"
            />
          </div>

          <div className="form-group">
            <label htmlFor="gdon-email">Email address *</label>
            <input
              id="gdon-email"
              type="email"
              required
              value={form.email}
              onChange={update("email")}
              placeholder="you@example.com"
            />
            <p className="koje-donate-field-hint">Your receipt goes here.</p>
          </div>

          {error && (
            <p className="koje-donate-error" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="ul-btn koje-donate-submit"
            disabled={status === "submitting" || !valid}
          >
            <i className="flaticon-fast-forward-double-right-arrows-symbol" />
            {status === "submitting"
              ? "Taking you to checkout…"
              : "Continue to payment"}
          </button>

          {/* Named so the donor recognises the page they land on — an unexpected
            domain at the moment of paying is what makes people abandon. */}
          <p className="koje-donate-secure">
            <i className="bi bi-lock-fill" aria-hidden="true" /> Payment is
            handled securely by Paystack. We never see your card details.
          </p>
        </form>
      )}
    </div>
  );
}
