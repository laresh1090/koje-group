"use client";
/* eslint-disable @next/next/no-img-element -- order photos come from the API's /storage */

import { useCallback, useEffect, useState } from "react";
import Link from "@/components/layout/siteLink";
import { useAuth } from "@/components/providers/authProvider";
import { auth as authApi, ApiError, essentials, imageUrl, type EssentialsCustomerOrder } from "@/utils/api";
import { ORDER_STEPS, SHOP_HREF, naira, productHref } from "@/data/essentials";
import { ShopLoading } from "./essentialsState";
import S from "./essentials.module.css";

/** What the address bar brought: ?track=&email= from an order email, ?linked= / ?link= from the link email. */
export type AccountParams = { track?: string; email?: string; linked?: string; link?: string };

const day = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "";

/** Order progress: Paid → Packed → On its way / Ready → Delivered / Collected. */
function OrderTrack({ order }: { order: EssentialsCustomerOrder }) {
  const steps = ORDER_STEPS[order.method];
  const at = steps.findIndex((s) => s.id === order.status);
  return (
    <ol className={S.track}>
      {steps.map((s, i) => (
        <li key={s.id} className={i <= at ? S.trackOn : ""}>
          <span>{i < at || (i === at && i === steps.length - 1) ? "✓" : i + 1}</span>
          <small>{s.label}</small>
        </li>
      ))}
    </ol>
  );
}

function OrderCard({ order }: { order: EssentialsCustomerOrder }) {
  const pickup = order.method === "pickup";
  const closed = order.status === "cancelled" || order.status === "refunded";
  const where = pickup
    ? [order.place_name, order.place_detail].filter(Boolean).join(" · ")
    : order.address
      ? [order.address, order.city, order.state].filter(Boolean).join(", ")
      : [order.city, order.state].filter(Boolean).join(", ");

  return (
    <article className={S.order}>
      <header className={S.orderHead}>
        <div>
          <small>Order</small>
          <b>{order.reference}</b>
        </div>
        <div>
          <small>Placed</small>
          <b>{day(order.created_at)}</b>
        </div>
        <div>
          <small>Total</small>
          <b>{naira(order.total)}</b>
        </div>
        <div>
          <small>Method</small>
          <b>{pickup ? "Pickup" : "Delivery"}</b>
        </div>
      </header>

      {closed ? (
        <p className={S.orderClosed}>
          <i className="bi bi-x-circle" aria-hidden="true" /> {order.status_label}{" "}
          {day(order.status === "refunded" ? order.refunded_at : order.cancelled_at)}. Questions? Reply to your receipt email.
        </p>
      ) : (
        <OrderTrack order={order} />
      )}

      <ul className={S.orderItems}>
        {order.items.map((it, i) => (
          <li key={`${it.slug}-${it.size}-${it.color}-${i}`}>
            {it.image && <img src={imageUrl(it.image) ?? ""} alt="" />}
            <span>
              <Link href={productHref(it.slug)}>{it.name}</Link>
              <small>
                Size {it.size}
                {it.color ? ` · ${it.color}` : ""} · Qty {it.qty}
              </small>
            </span>
          </li>
        ))}
      </ul>

      {where && (
        <p className={S.orderPlace}>
          <i className={`bi ${pickup ? "bi-shop" : "bi-geo-alt"}`} aria-hidden="true" /> {pickup ? "Collect from " : "Delivering to "}
          {where}
        </p>
      )}
    </article>
  );
}

/** Order number + email → that order (short form). Fills itself from an order email's link. */
function TrackForm({ initial }: { initial: { ref: string; email: string } }) {
  const [track, setTrack] = useState(initial);
  const [found, setFound] = useState<EssentialsCustomerOrder | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const lookUp = useCallback(async (ref: string, email: string) => {
    setBusy(true);
    setErr("");
    setFound(null);
    try {
      setFound((await essentials.track(ref.trim(), email.trim())).data);
    } catch (x) {
      setErr(
        x instanceof ApiError && x.status === 429
          ? "Too many tries. Please wait a minute and try again."
          : x instanceof ApiError && x.status !== 422
            ? x.message
            : "We couldn't find that order. Check the order number and email.",
      );
    } finally {
      setBusy(false);
    }
  }, []);

  // Opened from "Track my order" in an email: look it up straight away.
  useEffect(() => {
    if (!initial.ref || !initial.email) return;
    const t = window.setTimeout(() => lookUp(initial.ref, initial.email), 0);
    return () => window.clearTimeout(t);
  }, [initial.ref, initial.email, lookUp]);

  return (
    <>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          lookUp(track.ref, track.email);
        }}
      >
        <label className={S.field}>
          <span>Order number</span>
          <input value={track.ref} onChange={(e) => setTrack((t) => ({ ...t, ref: e.target.value }))} placeholder="KE-XXXXXX" required />
        </label>
        <label className={S.field}>
          <span>Email used at checkout</span>
          <input type="email" value={track.email} onChange={(e) => setTrack((t) => ({ ...t, email: e.target.value }))} required />
        </label>
        <button type="submit" className={`ul-btn ul-btn--outline ${S.fullBtn}`} disabled={busy}>
          <i className="flaticon-fast-forward-double-right-arrows-symbol" /> {busy ? "Looking…" : "Track Order"}
        </button>
      </form>
      {err && <p className={S.err}>{err}</p>}
      {found && <OrderCard order={found} />}
    </>
  );
}

/** Signed out: sign in, create an account, or track a guest order. */
function SignedOut({ params }: { params: AccountParams }) {
  const { login, adopt } = useAuth();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [f, setF] = useState({ name: "", email: "", password: "", confirm: "" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF((x) => ({ ...x, [k]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    if (mode === "up" && f.password !== f.confirm) return setErr("The passwords don't match.");
    setBusy(true);
    try {
      if (mode === "in") await login(f.email, f.password);
      else {
        const { user, token } = await authApi.register({
          name: f.name,
          email: f.email,
          password: f.password,
          password_confirmation: f.confirm,
        });
        adopt(user, token);
      }
    } catch (x) {
      setErr(x instanceof ApiError ? (x.firstError() ?? x.message) : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={S.acct}>
      <section className={S.acctCard}>
        <div className={S.acctTabs} role="tablist">
          <button type="button" role="tab" aria-selected={mode === "in"} className={mode === "in" ? S.acctTabOn : ""} onClick={() => setMode("in")}>
            Sign In
          </button>
          <button type="button" role="tab" aria-selected={mode === "up"} className={mode === "up" ? S.acctTabOn : ""} onClick={() => setMode("up")}>
            Create Account
          </button>
        </div>
        <p className={S.stepNote}>
          {mode === "in"
            ? "Welcome back. Sign in to see your orders and check out faster."
            : "Save your details for faster checkout and keep all your orders in one place."}
        </p>
        <form onSubmit={submit}>
          {mode === "up" && (
            <label className={S.field}>
              <span>Full name</span>
              <input value={f.name} onChange={set("name")} autoComplete="name" required />
            </label>
          )}
          <label className={S.field}>
            <span>Email address</span>
            <input type="email" value={f.email} onChange={set("email")} autoComplete="email" required />
          </label>
          <label className={S.field}>
            <span>Password</span>
            <input type="password" value={f.password} onChange={set("password")} autoComplete={mode === "in" ? "current-password" : "new-password"} required />
          </label>
          {mode === "up" && (
            <label className={S.field}>
              <span>Confirm password</span>
              <input type="password" value={f.confirm} onChange={set("confirm")} autoComplete="new-password" required />
            </label>
          )}
          {err && <p className={S.err}>{err}</p>}
          <button type="submit" className={`ul-btn ${S.fullBtn}`} disabled={busy}>
            <i className="flaticon-fast-forward-double-right-arrows-symbol" />{" "}
            {busy ? "Please wait…" : mode === "in" ? "Sign In" : "Create Account"}
          </button>
        </form>
      </section>

      <section className={`${S.acctCard} ${S.acctTrack}`}>
        <h3>Bought as a guest?</h3>
        <p className={S.stepNote}>
          Track your order with the order number from your receipt email. Sign in with the same email to keep your orders
          together.
        </p>
        <TrackForm initial={{ ref: params.track ?? "", email: params.email ?? "" }} />
      </section>
    </div>
  );
}

/** Signed in: orders, saved details, sign out. */
function SignedIn({ params }: { params: AccountParams }) {
  const { user, logout } = useAuth();
  const [tab, setTab] = useState<"orders" | "details">("orders");
  const [orders, setOrders] = useState<EssentialsCustomerOrder[] | null>(null);
  const [unlinked, setUnlinked] = useState(0);
  const [error, setError] = useState("");
  const [linkMsg, setLinkMsg] = useState("");
  const [sending, setSending] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await essentials.myOrders();
      setOrders(res.data);
      setUnlinked(res.unlinked);
      setError("");
    } catch (x) {
      setError(x instanceof ApiError ? x.message : "We couldn't load your orders.");
    }
  }, []);

  useEffect(() => {
    const t = window.setTimeout(load, 0);
    return () => window.clearTimeout(t);
  }, [load]);

  const sendLink = async () => {
    setSending(true);
    try {
      setLinkMsg((await essentials.requestLink()).message);
    } catch (x) {
      setLinkMsg(x instanceof ApiError ? (x.firstError() ?? x.message) : "We couldn't send the link. Please try again.");
    } finally {
      setSending(false);
    }
  };

  const linked = params.linked !== undefined ? Number(params.linked) : null;
  const tracked = params.track && !orders?.some((o) => o.reference === params.track?.toUpperCase());

  return (
    <div className={S.dash}>
      <aside className={S.dashSide}>
        <span className={S.avatar}>{user?.name?.[0]?.toUpperCase() ?? "K"}</span>
        <b>{user?.name}</b>
        <small>{user?.email}</small>
        <nav>
          <button type="button" className={tab === "orders" ? S.dashOn : ""} onClick={() => setTab("orders")}>
            My Orders {orders && <i>{orders.length}</i>}
          </button>
          <button type="button" className={tab === "details" ? S.dashOn : ""} onClick={() => setTab("details")}>
            My Details
          </button>
          <button type="button" onClick={() => void logout()}>
            Sign Out
          </button>
        </nav>
      </aside>

      <div className={S.dashMain}>
        {tab === "orders" ? (
          <>
            <h2 className={S.dashTitle}>My Orders</h2>

            {linked !== null && (
              <p className={S.acctNotice}>
                <i className="bi bi-check-circle" aria-hidden="true" />{" "}
                {linked > 0 ? `Done: ${linked} past order${linked === 1 ? "" : "s"} added to your account.` : "Those orders are already in your account."}
              </p>
            )}
            {params.link === "expired" && (
              <p className={`${S.acctNotice} ${S.acctNoticeWarn}`}>
                <i className="bi bi-exclamation-circle" aria-hidden="true" /> That link has expired or was already used. Ask for a new one below.
              </p>
            )}

            {unlinked > 0 && (
              <div className={S.acctNotice}>
                <span>
                  <i className="bi bi-bag-check" aria-hidden="true" /> We found {unlinked} past order{unlinked === 1 ? "" : "s"} placed with{" "}
                  <b>{user?.email}</b> before you signed in.
                </span>
                {linkMsg ? (
                  <span>{linkMsg}</span>
                ) : (
                  <button type="button" className="ul-btn ul-btn--sm" onClick={sendLink} disabled={sending}>
                    {sending ? "Sending…" : "Email me a link to add them"}
                  </button>
                )}
              </div>
            )}

            {error ? (
              <div className={S.empty}>
                <h3>We couldn&apos;t load your orders</h3>
                <p>{error}</p>
                <button type="button" className="ul-btn" onClick={load}>
                  <i className="bi bi-arrow-clockwise" /> Try again
                </button>
              </div>
            ) : !orders ? (
              <ShopLoading label="Loading your orders…" />
            ) : orders.length ? (
              orders.map((o) => <OrderCard key={o.reference} order={o} />)
            ) : (
              <div className={S.empty}>
                <h3>No orders yet</h3>
                <p>When you buy something, it shows up here.</p>
                <Link href={SHOP_HREF} className="ul-btn">
                  <i className="flaticon-fast-forward-double-right-arrows-symbol" /> Start Shopping
                </Link>
              </div>
            )}

            {tracked && (
              <section className={`${S.acctCard} ${S.acctTrack} mt-4`}>
                <h3>Track an order</h3>
                <TrackForm initial={{ ref: params.track ?? "", email: params.email ?? "" }} />
              </section>
            )}
          </>
        ) : (
          <>
            <h2 className={S.dashTitle}>My Details</h2>
            <div className={S.acctCard}>
              <dl className={S.details}>
                <div>
                  <dt>Name</dt>
                  <dd>{user?.name}</dd>
                </div>
                <div>
                  <dt>Email</dt>
                  <dd>{user?.email}</dd>
                </div>
              </dl>
              <p className={S.stepNote}>Your delivery address is saved the first time you check out.</p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default function AccountView({ params = {} }: { params?: AccountParams }) {
  const { user, loading } = useAuth();
  if (loading) return <p className="text-center">Loading…</p>;
  return user ? <SignedIn params={params} /> : <SignedOut params={params} />;
}
