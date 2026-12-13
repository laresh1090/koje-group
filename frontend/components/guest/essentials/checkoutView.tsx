"use client";
/* eslint-disable @next/next/no-img-element -- product photos will come from the API's /storage */

import { useEffect, useMemo, useState } from "react";
import Link from "@/components/layout/siteLink";
import { CART_HREF, SHOP_HREF, naira } from "@/data/essentials";
import { useAuth } from "@/components/providers/authProvider";
import { ApiError, essentials, type EssentialsCartRequest, type EssentialsQuote, type EssentialsQuoteLine } from "@/utils/api";
import { cart, useCart } from "./cart";
import { useCatalogue } from "./catalogue";
import { ShopError, ShopLoading } from "./essentialsState";
import S from "./essentials.module.css";

type Method = "delivery" | "pickup";

const NG_STATES = [
  "Abia", "Adamawa", "Akwa Ibom", "Anambra", "Bauchi", "Bayelsa", "Benue", "Borno", "Cross River", "Delta",
  "Ebonyi", "Edo", "Ekiti", "Enugu", "FCT - Abuja", "Gombe", "Imo", "Jigawa", "Kaduna", "Kano", "Katsina",
  "Kebbi", "Kogi", "Kwara", "Lagos", "Nasarawa", "Niger", "Ogun", "Ondo", "Osun", "Oyo", "Plateau", "Rivers",
  "Sokoto", "Taraba", "Yobe", "Zamfara",
];

/** What to tell the customer about a cart line the server can't sell as asked. */
const problemText = (l: EssentialsQuoteLine) =>
  l.problem === "removed"
    ? "No longer available"
    : l.problem === "sold_out"
      ? "Sold out"
      : l.problem === "only_n_left"
        ? `Only ${l.available} left`
        : null;

/**
 * Guest checkout: contact details, delivery or pickup, and the order summary.
 *
 * The summary's prices come from the server (`quote`), re-fetched whenever the
 * cart or delivery choice changes, so what is shown is what will be charged.
 * "Pay" places the order and sends the customer to Paystack; the cart is only
 * cleared once the thank-you page has confirmed the payment.
 */
export default function CheckoutView() {
  const { user } = useAuth();
  const { rows, count, subtotal, loading, error, retry } = useCart();
  const catalogue = useCatalogue().data;
  const zones = catalogue?.zones ?? [];
  const pickups = catalogue?.pickups ?? [];

  const [method, setMethod] = useState<Method>("delivery");
  // Empty until chosen: the first zone / pickup point is the default.
  const [zoneId, setZoneId] = useState("");
  const [pickupId, setPickupId] = useState("");
  const [form, setForm] = useState({
    name: user?.name ?? "",
    email: user?.email ?? "",
    phone: "",
    address: "",
    city: "",
    state: "Lagos",
    landmark: "",
    notes: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);
  const [quote, setQuote] = useState<EssentialsQuote | null>(null);
  const [quoteTick, setQuoteTick] = useState(0);
  // Discount code: what's typed, and what has been applied (sent to the server).
  const [codeInput, setCodeInput] = useState("");
  const [code, setCode] = useState<string | null>(null);

  const zone = zones.find((z) => z.id === zoneId) ?? zones[0];
  const pickup = pickups.find((p) => p.id === pickupId) ?? pickups[0];

  // What the server needs to price this cart. Serialised so the effect below
  // only re-runs when something that changes the price changes.
  const request: EssentialsCartRequest = useMemo(
    () => ({
      items: rows.map((r) => ({ slug: r.slug, size: r.size, color: r.color || null, qty: r.qty })),
      method,
      zone_id: method === "delivery" && zone ? Number(zone.id) : null,
      pickup_id: method === "pickup" && pickup ? Number(pickup.id) : null,
      code,
      // Only with a code: lets the server check "once per customer" rules early.
      email: code && /^\S+@\S+\.\S+$/.test(form.email.trim()) ? form.email.trim() : null,
    }),
    [rows, method, zone, pickup, code, form.email],
  );
  const requestKey = JSON.stringify(request);

  useEffect(() => {
    if (!request.items.length) return;
    let live = true;
    const t = window.setTimeout(() => {
      essentials
        .quote(request)
        .then((res) => live && setQuote(res.data))
        .catch(() => live && setQuote(null)); // fall back to the shop's own prices
    }, 250);
    return () => {
      live = false;
      window.clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed by the serialised request
  }, [requestKey, quoteTick]);

  // Use the server's figures once they match this cart; the shop's until then.
  const fresh = quote && quote.lines.length === rows.length && quote.method === method ? quote : null;
  // Server line keys are built the same way as the cart's: slug|size|colour.
  const lineFor = (key: string) => fresh?.lines.find((l) => l.key === key);
  const fallbackFee = (method === "delivery" ? zone?.fee : pickup?.fee) ?? 0;
  const fee = fresh ? fresh.delivery_fee : fallbackFee;
  const total = fresh ? fresh.total : subtotal + fallbackFee;
  const problems = fresh?.lines.filter((l) => l.problem) ?? [];
  const discount = fresh?.discount ?? 0;
  const applied = fresh?.discount_code ?? null;
  const codeError = code ? (errors.code ?? fresh?.code_error ?? null) : null;

  const applyCode = () => {
    const c = codeInput.trim().toUpperCase();
    setErrors(({ code: _drop, ...rest }) => rest); // eslint-disable-line @typescript-eslint/no-unused-vars
    setCode(c || null);
  };
  const removeCode = () => {
    setErrors(({ code: _drop, ...rest }) => rest); // eslint-disable-line @typescript-eslint/no-unused-vars
    setCode(null);
    setCodeInput("");
  };

  /** Bring the cart in line with what can be bought. */
  const fixCart = () => {
    for (const l of problems) {
      const row = rows.find((r) => r.slug === l.slug && r.size === l.size && (r.color || null) === l.color);
      if (!row) continue;
      if (l.problem === "only_n_left") cart.setQty(row.key, l.available);
      else cart.remove(row.key);
    }
  };

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const validate = () => {
    const e: Record<string, string> = {};
    if (!form.name.trim()) e.name = "Enter your full name.";
    if (!/^\S+@\S+\.\S+$/.test(form.email)) e.email = "Enter a valid email address.";
    if (form.phone.replace(/\D/g, "").length < 10) e.phone = "Enter a valid phone number.";
    if (method === "delivery" && !zone) e.zone = "Delivery isn't available yet. Please choose pickup.";
    if (method === "pickup" && !pickup) e.pickup = "Pickup isn't available yet. Please choose delivery.";
    if (method === "delivery") {
      if (!form.address.trim()) e.address = "Enter your delivery address.";
      if (!form.city.trim()) e.city = "Enter your town or city.";
    }
    setErrors(e);
    return !Object.keys(e).length;
  };

  const pay = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setPayError(null);
    if (!validate()) {
      document.querySelector(`.${S.fieldErr}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    if (problems.length) {
      setPayError("Some items in your bag have changed. Update your bag to continue.");
      return;
    }
    if (codeError) {
      setPayError("That discount code can't be used. Remove it or try another.");
      return;
    }
    setPaying(true);
    try {
      const delivery = method === "delivery";
      const res = await essentials.checkout({
        ...request,
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        address: delivery ? form.address.trim() : null,
        city: delivery ? form.city.trim() : null,
        state: delivery ? form.state : null,
        landmark: delivery ? form.landmark.trim() || null : null,
        notes: form.notes.trim() || null,
      });
      // Off to Paystack. The cart stays until the payment is confirmed.
      window.location.assign(res.data.authorization_url);
    } catch (err) {
      setPaying(false);
      if (err instanceof ApiError && err.status === 422 && err.errors) {
        if (err.errors.items || err.errors.code) setQuoteTick((n) => n + 1); // something changed: re-price it
        const mapped: Record<string, string> = {};
        for (const [k, v] of Object.entries(err.errors)) {
          mapped[k === "zone_id" ? "zone" : k === "pickup_id" ? "pickup" : k] = v[0];
        }
        setErrors(mapped);
        setPayError(err.firstError() ?? err.message);
      } else {
        setPayError(err instanceof ApiError ? err.message : "We couldn't start your payment. Please try again.");
      }
    }
  };

  if (error) return <ShopError message={error} retry={retry} />;
  if (loading && !paying) return <ShopLoading label="Loading checkout…" />;

  if (!rows.length && !paying) {
    return (
      <div className={S.emptyCart}>
        <h2>Nothing to check out yet</h2>
        <p>Your cart is empty. Add a few pieces and come back here to pay.</p>
        <Link href={SHOP_HREF} className="ul-btn">
          <i className="flaticon-fast-forward-double-right-arrows-symbol" /> Go Shopping
        </Link>
      </div>
    );
  }

  const field = (k: keyof typeof form, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className={`${S.field} ${errors[k] ? S.fieldErr : ""}`}>
      <span>{label}</span>
      <input value={form[k]} onChange={set(k)} {...props} />
      {errors[k] && <small>{errors[k]}</small>}
    </label>
  );

  return (
    <form className={S.checkout} onSubmit={pay} noValidate>
      <div className={S.checkoutMain}>
        {/* step 1 */}
        <section className={S.step}>
          <h3 className={S.stepTitle}>
            <span>1</span> Your Details
          </h3>
          <p className={S.stepNote}>No account needed. We&apos;ll send your receipt and order updates to your email and phone.</p>
          <div className={S.fields2}>
            {field("name", "Full name", { autoComplete: "name" })}
            {field("phone", "Phone number", { type: "tel", autoComplete: "tel", placeholder: "080..." })}
          </div>
          {field("email", "Email address", { type: "email", autoComplete: "email", placeholder: "Your receipt goes here" })}
        </section>

        {/* step 2 */}
        <section className={S.step}>
          <h3 className={S.stepTitle}>
            <span>2</span> How do you want it?
          </h3>
          <div className={S.methods} role="radiogroup" aria-label="Delivery method">
            {(
              [
                { id: "delivery", title: "Home Delivery", text: "We bring it to your door" },
                { id: "pickup", title: "Pickup", text: "Collect it yourself, free" },
              ] as const
            ).map((m) => (
              <label key={m.id} className={`${S.method} ${method === m.id ? S.methodOn : ""}`}>
                <input type="radio" name="method" checked={method === m.id} onChange={() => setMethod(m.id)} />
                <b>{m.title}</b>
                <small>{m.text}</small>
              </label>
            ))}
          </div>

          {method === "delivery" ? (
            <>
              <h4 className={S.subTitle}>Delivery area</h4>
              <div className={S.options}>
                {!zones.length && <p className={S.stepNote}>{"Delivery isn't available yet. Please choose pickup."}</p>}
                {zones.map((z) => (
                  <label key={z.id} className={`${S.opt} ${z.id === zone?.id ? S.optOn : ""}`}>
                    <input type="radio" name="zone" checked={z.id === zone?.id} onChange={() => setZoneId(z.id)} />
                    <span className={S.optTxt}>
                      <b>{z.name}</b>
                      <small>{z.areas}</small>
                      <small>{z.eta}</small>
                    </span>
                    <strong>{naira(z.fee)}</strong>
                  </label>
                ))}
              </div>

              <h4 className={S.subTitle}>Delivery address</h4>
              {field("address", "Street address", { autoComplete: "street-address", placeholder: "House number and street" })}
              <div className={S.fields2}>
                {field("city", "Town / City", { autoComplete: "address-level2" })}
                <label className={S.field}>
                  <span>State</span>
                  <select value={form.state} onChange={set("state")}>
                    {NG_STATES.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </label>
              </div>
              {field("landmark", "Nearest landmark (optional)")}
            </>
          ) : (
            <>
              <h4 className={S.subTitle}>Choose a pickup point</h4>
              <div className={S.options}>
                {!pickups.length && <p className={S.stepNote}>{"Pickup isn't available yet. Please choose delivery."}</p>}
                {pickups.map((p) => (
                  <label key={p.id} className={`${S.opt} ${p.id === pickup?.id ? S.optOn : ""}`}>
                    <input type="radio" name="pickup" checked={p.id === pickup?.id} onChange={() => setPickupId(p.id)} />
                    <span className={S.optTxt}>
                      <b>{p.name}</b>
                      <small>{p.address}</small>
                      <small>{p.hours}</small>
                    </span>
                    <strong>{p.fee ? naira(p.fee) : "Free"}</strong>
                  </label>
                ))}
              </div>
              <p className={S.stepNote}>We&apos;ll text you when your order is ready to collect. Bring your order number.</p>
            </>
          )}

          <label className={S.field}>
            <span>Order notes (optional)</span>
            <textarea rows={3} value={form.notes} onChange={set("notes")} placeholder="Anything we should know?" />
          </label>
        </section>
      </div>

      {/* summary */}
      <aside className={`${S.summary} ${S.summarySticky}`}>
        <h3>
          Order Summary <span className={S.muted}>({count})</span>
        </h3>
        <ul className={S.miniLines}>
          {rows.map((r) => (
            <li key={r.key}>
              <span className={S.miniImg}>
                <img src={r.product.images[0]} alt="" />
                <i>{r.qty}</i>
              </span>
              <span className={S.miniInfo}>
                <b>{r.product.name}</b>
                <small>
                  Size {r.size}
                  {r.color ? ` · ${r.color}` : ""}
                </small>
                {lineFor(r.key)?.problem && <small className={S.lowStockText}>{problemText(lineFor(r.key)!)}</small>}
              </span>
              <span>{naira(lineFor(r.key)?.problem ? 0 : (lineFor(r.key)?.line_total ?? r.lineTotal))}</span>
            </li>
          ))}
        </ul>
        {problems.length > 0 && (
          <div className="alert alert-warning py-2 small">
            Some items have changed since you added them.{" "}
            <button type="button" className={S.linkBtn} onClick={fixCart}>
              Update my bag
            </button>
          </div>
        )}
        <div className={S.codeBox}>
          {applied ? (
            <p className={S.codeApplied}>
              <i className="bi bi-tag-fill" aria-hidden="true" /> <b>{applied.code}</b> · {applied.label}
              {applied.type === "free_delivery" && !discount && " (nothing to take off here)"}
              <button type="button" className={S.linkBtn} onClick={removeCode}>
                Remove
              </button>
            </p>
          ) : (
            <label className={`${S.field} ${codeError ? S.fieldErr : ""}`}>
              <span>Discount code</span>
              <span className={S.codeRow}>
                <input
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value)}
                  onKeyDown={(e) => {
                    // Enter applies the code; it must not submit (pay) the form.
                    if (e.key === "Enter") {
                      e.preventDefault();
                      applyCode();
                    }
                  }}
                  placeholder="e.g. WELCOME10"
                  autoCapitalize="characters"
                />
                <button type="button" className="ul-btn ul-btn--outline ul-btn--sm" onClick={applyCode} disabled={!codeInput.trim()}>
                  Apply
                </button>
              </span>
              {codeError && (
                <small>
                  {codeError}{" "}
                  <button type="button" className={S.linkBtn} onClick={removeCode}>
                    Clear
                  </button>
                </small>
              )}
            </label>
          )}
        </div>
        <dl>
          <div>
            <dt>Subtotal</dt>
            <dd>{naira(fresh ? fresh.subtotal : subtotal)}</dd>
          </div>
          <div>
            <dt>{method === "delivery" ? `Delivery · ${zone?.name ?? ""}` : "Pickup"}</dt>
            <dd>{fee ? naira(fee) : "Free"}</dd>
          </div>
          {discount > 0 && (
            <div>
              <dt>Discount · {applied?.code}</dt>
              <dd className={S.discountAmt}>−{naira(discount)}</dd>
            </div>
          )}
          <div className={S.totalRow}>
            <dt>
              Total <small className={S.muted}>(VAT included)</small>
            </dt>
            <dd>{naira(total)}</dd>
          </div>
        </dl>
        {payError && (
          <p className="text-danger small" role="alert">
            {payError}
          </p>
        )}
        <button type="submit" className={`ul-btn ${S.fullBtn}`} disabled={paying || problems.length > 0}>
          <i className="flaticon-fast-forward-double-right-arrows-symbol" /> {paying ? "Taking you to payment…" : `Pay ${naira(total)}`}
        </button>
        <p className={S.secure}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect width="18" height="11" x="3" y="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" />
          </svg>
          You&apos;ll pay securely on Paystack: card, bank transfer or USSD.
        </p>
        <Link href={CART_HREF} className={S.backLink}>
          ← Back to cart
        </Link>
      </aside>
    </form>
  );
}
