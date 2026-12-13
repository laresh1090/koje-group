"use client";
/* eslint-disable @next/next/no-img-element -- the popup image will come from the admin upload (/storage) */

/**
 * Offer popup (newsletter sign-up + discount code). Settings live in
 * data/popup.ts until the admin screen owns them.
 *
 * Shows once per visitor per `showAgainAfterDays`, only on the arms listed in
 * `where`, never on cart/checkout/account pages, and never on top of an
 * already-open dialog.
 */

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Modal } from "react-bootstrap";
import Link from "@/components/layout/siteLink";
import { api, ApiError } from "@/utils/api";
import { POPUP_QUIET_PATHS, SITE_POPUP, type SiteArm } from "@/data/popup";
import { isEssentialsPath, isInitiativePath, isOriginalsPath } from "@/utils/sitePath";
import P from "./sitePopup.module.css";

const SEEN_KEY = "koje_popup_seen";
export const POPUP_PREVIEW_EVENT = "koje-popup-preview";

const armOf = (path: string): SiteArm =>
  isEssentialsPath(path) ? "essentials" : isOriginalsPath(path) ? "originals" : isInitiativePath(path) ? "initiative" : "group";

const today = () => new Date().toISOString().slice(0, 10);

function recentlySeen(): boolean {
  try {
    const raw = localStorage.getItem(SEEN_KEY);
    if (!raw) return false;
    const seen = JSON.parse(raw) as { id: string; at: number };
    if (seen.id !== SITE_POPUP.id) return false;
    return Date.now() - seen.at < SITE_POPUP.showAgainAfterDays * 86_400_000;
  } catch {
    return false;
  }
}

function markSeen() {
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify({ id: SITE_POPUP.id, at: Date.now() }));
  } catch {
    /* storage blocked: it may show again next visit, which is fine */
  }
}

export default function SitePopup() {
  const s = SITE_POPUP;
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "done">(s.collectEmail ? "idle" : "done");
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Decide whether (and when) to open on this page.
  useEffect(() => {
    const forced = new URLSearchParams(window.location.search).get("popup") === "show";
    const quiet = POPUP_QUIET_PATHS.some((p) => pathname.includes(p));
    const inWindow = (!s.startsAt || today() >= s.startsAt) && (!s.endsAt || today() <= s.endsAt);
    const eligible = forced || (s.enabled && inWindow && !quiet && s.where.includes(armOf(pathname)) && !recentlySeen());
    if (!eligible) return;

    const t = window.setTimeout(
      () => {
        // don't stack on top of another dialog (event sign-up, cart drawer…)
        if (!forced && document.querySelector(".modal.show, [aria-modal='true']")) return;
        setOpen(true);
      },
      forced ? 300 : s.delaySeconds * 1000,
    );
    return () => window.clearTimeout(t);
  }, [pathname, s]);

  // The local preview switcher can open it on demand.
  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener(POPUP_PREVIEW_EVENT, show);
    return () => window.removeEventListener(POPUP_PREVIEW_EVENT, show);
  }, []);

  const close = () => {
    setOpen(false);
    markSeen();
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus("sending");
    setError(null);
    try {
      await api("/newsletter/subscribe", { method: "POST", body: { email } });
      setStatus("done");
      markSeen();
    } catch (err) {
      setStatus("idle");
      setError(err instanceof ApiError ? (err.firstError() ?? err.message) : "Something went wrong. Please try again.");
    }
  };

  const copy = async () => {
    if (!s.code) return;
    try {
      await navigator.clipboard.writeText(s.code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked: the code is on screen anyway */
    }
  };

  const done = status === "done";

  return (
    <Modal show={open} onHide={close} centered size="lg" contentClassName={P.content} aria-labelledby="site-popup-title">
      <div className={P.wrap}>
        <button type="button" className={P.close} aria-label="Close" onClick={close}>
          <i className="bi bi-x-lg" />
        </button>
        <div className={P.media}>
          <img src={s.image} alt="" />
        </div>

        <div className={P.body}>
          <span className="ul-section-sub-title">{s.eyebrow}</span>
          <h2 id="site-popup-title" className={P.title}>
            {done ? s.successTitle : s.title}
          </h2>
          <p className={P.text}>{done ? s.successText : s.text}</p>

          {!done ? (
            <form onSubmit={submit} className={P.form} noValidate>
              <label htmlFor="site-popup-email" className="visually-hidden">
                Email address
              </label>
              <input
                id="site-popup-email"
                type="email"
                required
                autoComplete="email"
                placeholder="Your email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={P.input}
                disabled={status === "sending"}
              />
              {error && <p className={P.error}>{error}</p>}
              <button type="submit" className="ul-btn" disabled={status === "sending" || !email}>
                <i className="flaticon-fast-forward-double-right-arrows-symbol" />
                {status === "sending" ? "Sending…" : s.code ? "Get My Code" : "Sign Me Up"}
              </button>
              <button type="button" className={P.skip} onClick={close}>
                No thanks
              </button>
              <small className={P.fine}>We only send style news and offers. Unsubscribe any time.</small>
            </form>
          ) : (
            <>
              {s.code && (
                <div className={P.code}>
                  <span>{s.code}</span>
                  <button type="button" onClick={copy}>
                    <i className={`bi ${copied ? "bi-check2" : "bi-copy"}`} /> {copied ? "Copied" : "Copy"}
                  </button>
                </div>
              )}
              <Link href={s.button.href} className="ul-btn" onClick={close}>
                <i className="flaticon-fast-forward-double-right-arrows-symbol" /> {s.button.text}
              </Link>
            </>
          )}
        </div>
      </div>
    </Modal>
  );
}
