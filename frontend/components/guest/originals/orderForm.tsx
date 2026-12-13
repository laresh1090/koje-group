"use client";

/* eslint-disable @next/next/no-img-element -- images come from the API's /storage, not Next's optimiser */

import { useRef, useState } from "react";
import Link from "@/components/layout/siteLink";
import { useAuth } from "@/components/providers/authProvider";
import { ORIGINALS_BASE, collectionHref, fieldsFor, genderLabel, naira, outfitHref } from "@/data/originals";
import {
  ApiError,
  imageUrl,
  originals,
  type OriginalsMeasurementField,
  type OriginalsOutfit,
} from "@/utils/api";
import { OriginalsError, OriginalsLoading, OutfitNotFound } from "./originalsState";
import { useGuide, useOutfit } from "./useOriginals";
import S from "./originals.module.css";

/**
 * The bespoke order flow on the site's form-wizard layout (.ul-wz): fabric →
 * measurements → contact details → review.
 *
 * Always for ONE outfit, taken from the URL (/koje-originals/outfits/<slug>/order).
 * There is no outfit picker: people arrive here from an outfit, and the
 * backend only accepts an order placed against an outfit too.
 */

type Method = "enter" | "upload" | "fitting";
type Unit = "cm" | "in";
type CustomRow = { key: number; name: string; value: string };

const STEPS = [
  { title: "Your outfit", sub: "Choose the fabric you want it made in." },
  { title: "Your measurements", sub: "Enter them, paste or upload ones you have, or book a fitting with us." },
  { title: "Your details", sub: "We only use these to contact you about this order." },
  { title: "Check your order", sub: "Make sure everything looks right before you send it." },
];
const MAX_FILES = 5;
const MAX_FILE_MB = 10;

const METHODS: { id: Method; label: string; note: string }[] = [
  { id: "enter", label: "Enter my measurements", note: "Type them in, in cm or inches" },
  { id: "upload", label: "Paste or upload", note: "Use measurements you already have" },
  { id: "fitting", label: "Book a fitting", note: "We measure you, in person or by video" },
];

const methodLabel: Record<Method, string> = {
  enter: "Entered on the form",
  upload: "Pasted / uploaded",
  fitting: "Fitting booked",
};

const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
const fmtDate = (d: string) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

/** Which step a server-side validation error belongs to, so the form can jump back to it. */
function stepOfField(key: string): number {
  if (key === "fabric_id" || key === "needed_by" || key === "notes") return 0;
  if (["name", "email", "phone", "city", "contact_by"].includes(key)) return 2;
  return 1;
}

/** Loads the outfit and the measurement list, then shows the form. */
export default function OrderForm({ slug, initialFabric }: { slug: string; initialFabric?: number }) {
  const outfit = useOutfit(slug);
  const guide = useGuide();

  if (outfit.loading || guide.loading) return <OriginalsLoading label="Loading your order…" />;
  if (outfit.notFound) return <OutfitNotFound />;
  if (!outfit.data || !guide.data) {
    return (
      <OriginalsError
        message={outfit.error ?? guide.error ?? "Could not load the order form."}
        retry={() => {
          if (outfit.error) outfit.retry();
          if (guide.error) guide.retry();
        }}
      />
    );
  }

  return <OrderWizard outfit={outfit.data} allFields={guide.data.measurement_fields} initialFabric={initialFabric} />;
}

function OrderWizard({
  outfit,
  allFields,
  initialFabric,
}: {
  outfit: OriginalsOutfit;
  allFields: OriginalsMeasurementField[];
  initialFabric?: number;
}) {
  const { user } = useAuth();
  const topRef = useRef<HTMLDivElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [reference, setReference] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // 1 — fabric (only this outfit's; preselected when the outfit page passed one)
  const [fabricId, setFabricId] = useState<number | null>(
    outfit.fabrics.some((f) => f.id === initialFabric)
      ? initialFabric!
      : outfit.fabrics.length === 1
        ? outfit.fabrics[0].id
        : null
  );
  const [neededBy, setNeededBy] = useState("");
  const [notes, setNotes] = useState("");

  // 2 — measurements
  const [method, setMethod] = useState<Method>("enter");
  const [unit, setUnit] = useState<Unit>("cm");
  const [values, setValues] = useState<Record<string, string>>({});
  const [custom, setCustom] = useState<CustomRow[]>([]);
  const [pasted, setPasted] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const [fittingType, setFittingType] = useState<"in-person" | "video">("in-person");
  const [fittingDate, setFittingDate] = useState("");

  // 3 — details. `undefined` = not edited, so a signed-in user's name and
  // email show through until they type over them.
  const [name, setName] = useState<string | undefined>();
  const [email, setEmail] = useState<string | undefined>();
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [contactBy, setContactBy] = useState<"whatsapp" | "call" | "email">("whatsapp");

  // 4
  const [agreed, setAgreed] = useState(false);

  const fabric = outfit.fabrics.find((f) => f.id === fabricId);
  const fields = fieldsFor(allFields, outfit.gender);
  const fullName = name ?? user?.name ?? "";
  const emailValue = email ?? user?.email ?? "";
  const today = new Date().toISOString().slice(0, 10);

  /* ---------------------------------------------------------------- helpers */

  const scrollTop = () => {
    // Wait for the next step to render before measuring where to scroll.
    requestAnimationFrame(() => topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  function addFiles(list: FileList | null) {
    if (!list) return;
    const limit = MAX_FILE_MB * 1024 * 1024;
    const incoming = Array.from(list);
    const tooBig = incoming.filter((f) => f.size > limit);
    setFiles((prev) => [...prev, ...incoming.filter((f) => f.size <= limit)].slice(0, MAX_FILES));
    setErrors((e) => ({ ...e, files: tooBig.length ? `${tooBig.map((f) => f.name).join(", ")} is over ${MAX_FILE_MB}MB.` : "" }));
  }

  function validate(s: number) {
    const e: Record<string, string> = {};

    if (s === 0 && !fabric) e.fabric = "Choose a fabric.";
    if (s === 1) {
      if (method === "enter") {
        for (const f of fields) if (!(parseFloat(values[f.key] ?? "") > 0)) e[`m_${f.key}`] = "Required";
        custom.forEach((r) => {
          if (r.name.trim() && !(parseFloat(r.value) > 0)) e[`c_${r.key}`] = "Add a number";
        });
      }
      if (method === "upload" && !pasted.trim() && files.length === 0) e.upload = "Paste your measurements or upload at least one file.";
      if (method === "fitting" && !fittingDate) e.fittingDate = "Pick a preferred date.";
    }
    if (s === 2) {
      if (!fullName.trim()) e.name = "Enter your name.";
      if (!isEmail(emailValue.trim())) e.email = "Enter a valid email address.";
      if (phone.replace(/\D/g, "").length < 7) e.phone = "Enter a phone number we can reach you on.";
    }
    if (s === 3 && !agreed) e.agreed = "Please tick to confirm.";

    setErrors(e);
    return Object.values(e).every((v) => !v);
  }

  function goTo(s: number) {
    setErrors({});
    setStep(s);
    scrollTop();
  }

  function next() {
    if (!validate(step)) return;
    goTo(Math.min(step + 1, STEPS.length - 1));
  }

  async function submit(ev: React.FormEvent) {
    ev.preventDefault();
    if (step < STEPS.length - 1) return next();
    if (!validate(3) || !fabric || submitting) return;

    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await originals.placeOrder(outfit.slug, {
        fabric_id: fabric.id,
        needed_by: neededBy || undefined,
        notes: notes.trim() || undefined,
        measurement_method: method,
        ...(method === "enter" && {
          unit,
          measurements: Object.fromEntries(fields.map((f) => [f.key, parseFloat(values[f.key])])),
          custom_measurements: custom
            .filter((r) => r.name.trim())
            .map((r) => ({ name: r.name.trim(), value: parseFloat(r.value) })),
        }),
        ...(method === "upload" && { pasted_measurements: pasted.trim() || undefined, files }),
        ...(method === "fitting" && { fitting_type: fittingType, fitting_date: fittingDate }),
        name: fullName.trim(),
        email: emailValue.trim(),
        phone: phone.trim(),
        city: city.trim() || undefined,
        contact_by: contactBy,
      });
      setReference(res.data.reference);
      scrollTop();
    } catch (err) {
      if (err instanceof ApiError && err.errors) {
        // Show each problem on its own field, and go back to the first step with one.
        const mapped: Record<string, string> = {};
        let first = STEPS.length - 1;
        for (const [key, msgs] of Object.entries(err.errors)) {
          const m = key.match(/^measurements\.(.+)$/);
          const local = m
            ? `m_${m[1]}`
            : key === "fabric_id"
              ? "fabric"
              : key === "fitting_date"
                ? "fittingDate"
                : key === "pasted_measurements" || key.startsWith("files")
                  ? "upload"
                  : key;
          mapped[local] = msgs[0];
          first = Math.min(first, stepOfField(key));
        }
        setErrors(mapped);
        setStep(first);
        setSubmitError("Please check the highlighted answers.");
        scrollTop();
      } else {
        setSubmitError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  /** A theme question wrapper (.ul-wq) with label and error. */
  const Q = ({ id, label, err, children, className = "" }: { id?: string; label: React.ReactNode; err?: string; children: React.ReactNode; className?: string }) => (
    <div className={`ul-wq${errors[err ?? ""] ? " ul-wq--error" : ""} ${className}`}>
      <label className="ul-wq-label" htmlFor={id}>
        {label}
      </label>
      {children}
      {err && errors[err] && <p className="ul-wq-err">{errors[err]}</p>}
    </div>
  );

  /* ------------------------------------------------------------ done state */

  if (reference) {
    return (
      <div ref={topRef} className="ul-wizard-done" style={{ scrollMarginTop: 140 }}>
        <div className="icon">
          <i className="bi bi-check-lg" />
        </div>
        <h2>Thank you, {fullName.split(" ")[0]}! Your order is in.</h2>
        <p>Keep this reference for any questions about your order.</p>
        <div className={S.ref}>{reference}</div>

        <ol className={S.nextList}>
          <li>We check your measurements and fabric within 2 working days.</li>
          <li>
            We contact you by {contactBy === "whatsapp" ? "WhatsApp" : contactBy === "call" ? "phone" : "email"} to confirm the final
            price and how to pay.
          </li>
          {method === "fitting" && <li>We confirm your fitting time.</li>}
          <li>
            Once paid, we start making your {outfit.name}
            {outfit.lead_time ? `, usually ready in ${outfit.lead_time}` : ""}.
          </li>
          <li>We arrange delivery or pickup with you.</li>
        </ol>

        <div className="d-flex flex-wrap gap-3 justify-content-center">
          <Link href={`${ORIGINALS_BASE}/collections`} className="ul-btn">
            <i className="flaticon-fast-forward-double-right-arrows-symbol" /> Browse More Designs
          </Link>
        </div>
      </div>
    );
  }

  /* ------------------------------------------------------------------ form */

  return (
    <div ref={topRef} className="ul-wz" style={{ scrollMarginTop: 140 }}>
      {/* LEFT: dark photo panel with the running order summary (hidden below lg by the theme). */}
      <aside
        className={`ul-wz-aside ${S.aside}`}
        style={{ "--wz-bg": `url("${imageUrl(outfit.images[0] ?? "/images/i/k008.jpg")}")` } as React.CSSProperties}
      >
        <div>
          <div className="ul-wz-aside-icon">
            <i className="bi bi-scissors" />
          </div>
          <h2 className="ul-wz-aside-title">{outfit.name}</h2>
          <p className="ul-wz-aside-body">
            {outfit.summary ?? "Made to your measurements, in the fabric you choose, and finished by hand."}
          </p>

          {(
            <>
              <div className={S.summary}>
                <div>
                  <span>Fabric</span>
                  <span>{fabric?.name ?? "—"}</span>
                </div>
                {outfit.lead_time && (
                  <div>
                    <span>Ready in</span>
                    <span>{outfit.lead_time}</span>
                  </div>
                )}
                {step >= 1 && (
                  <div>
                    <span>Measurements</span>
                    <span>{methodLabel[method]}</span>
                  </div>
                )}
              </div>
              {fabric && <div className={S.summaryPrice}>{naira(fabric.price)}</div>}
            </>
          )}
        </div>

        <div className="ul-wz-aside-note">
          <i className="bi bi-quote" />
          <p>No payment now. We confirm the final price, payment and delivery with you after checking your measurements.</p>
        </div>
      </aside>

      {/* RIGHT: the current step. */}
      <form className={`ul-wz-main ${S.form}`} onSubmit={submit} noValidate>
        <div className={S.mobileSummary}>
          <img src={imageUrl(outfit.images[0] ?? null)} alt="" />
          <div>
            <b>{outfit.name}</b>
            <br />
            {fabric ? fabric.name : "Choose a fabric"}
            {outfit.lead_time ? ` · ready in ${outfit.lead_time}` : ""}
          </div>
          {fabric && <strong>{naira(fabric.price)}</strong>}
        </div>

        {submitError && (
          <div className="ul-wizard-error" role="alert">
            {submitError}
          </div>
        )}

        <div className="ul-wz-head">
          <p className="ul-wz-eyebrow">
            Step {step + 1} of {STEPS.length} — Koje Originals Order
          </p>
          <h1 className="ul-wz-title">{STEPS[step].title}</h1>
          <p className="ul-wz-sub">{STEPS[step].sub}</p>
        </div>

        <div className="ul-wz-rail" aria-hidden>
          {STEPS.map((_, i) => (
            <span key={i} className={`ul-wz-tick${i === step ? " is-on" : i < step ? " is-done" : ""}`} />
          ))}
        </div>

        <div className="ul-wz-body">
          {/* ---------------- 1. outfit ---------------- */}
          {step === 0 && (
            <>
              <div className={S.picked}>
                <img src={imageUrl(outfit.images[0] ?? null)} alt="" />
                <div>
                  <b>{outfit.name}</b>
                  <span className={S.muted}>
                    {genderLabel[outfit.gender]}
                    {outfit.lead_time ? ` · ready in ${outfit.lead_time}` : ""}
                  </span>
                  <span className={S.pickedLinks}>
                    <Link href={outfitHref(outfit.slug)}>View outfit</Link>
                    <Link href={collectionHref()}>Choose a different outfit</Link>
                  </span>
                </div>
              </div>

              {Q({
                label: "Fabric",
                err: "fabric",
                children: (
                  <div className={S.fabrics} role="radiogroup" aria-label="Fabric">
                    {outfit.fabrics.map((f) => (
                      <label key={f.id} className={`ul-opt ${S.fabric}${f.id === fabricId ? " is-on" : ""}`}>
                        <input type="radio" name="fabric" checked={f.id === fabricId} onChange={() => setFabricId(f.id)} />
                        <span className={S.fabricTxt}>
                          <b>{f.name}</b>
                          {f.note && <small>{f.note}</small>}
                          <strong>{naira(f.price)}</strong>
                        </span>
                      </label>
                    ))}
                  </div>
                ),
              })}

              <div className={S.formGrid}>
                {Q({
                  id: "o-needed",
                  label: "Needed by (optional)",
                  children: <input id="o-needed" type="date" min={today} value={neededBy} onChange={(e) => setNeededBy(e.target.value)} />,
                })}
                {Q({
                  id: "o-notes",
                  label: "Style notes (optional)",
                  className: S.full,
                  children: (
                    <textarea
                      id="o-notes"
                      placeholder="e.g. longer sleeves, no embroidery, it's for a wedding on 12 December"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                    />
                  ),
                })}
              </div>
            </>
          )}

          {/* ---------------- 2. measurements ---------------- */}
          {step === 1 && (
            <>
              <div className={S.fabrics} role="radiogroup" aria-label="How to give your measurements">
                {METHODS.map((m) => (
                  <label key={m.id} className={`ul-opt ${S.fabric}${method === m.id ? " is-on" : ""}`}>
                    <input
                      type="radio"
                      name="method"
                      checked={method === m.id}
                      onChange={() => {
                        setMethod(m.id);
                        setErrors({});
                      }}
                    />
                    <span className={S.fabricTxt}>
                      <b>{m.label}</b>
                      <small>{m.note}</small>
                    </span>
                  </label>
                ))}
              </div>

              {method === "enter" && (
                <>
                  <div className={S.toolbar}>
                    <span className={S.muted}>
                      Not sure how?{" "}
                      <a href={`${ORIGINALS_BASE}/measurements`} target="_blank" rel="noopener noreferrer" style={{ color: "var(--ul-primary)", fontWeight: 700 }}>
                        Open the measuring guide <i className="bi bi-box-arrow-up-right" />
                      </a>
                    </span>
                    <div className={S.unit} role="group" aria-label="Unit">
                      {(["cm", "in"] as Unit[]).map((u) => (
                        <button key={u} type="button" className={unit === u ? S.unitOn : ""} aria-pressed={unit === u} onClick={() => setUnit(u)}>
                          {u === "cm" ? "cm" : "inches"}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className={S.fieldsGrid}>
                    {fields.map((f) => (
                      <div key={f.key}>
                      {Q({
                        id: `m-${f.key}`,
                        label: (
                          <>
                            {f.label}{" "}
                            {f.how_to && <i className="bi bi-question-circle" title={f.how_to} style={{ color: "var(--ul-p)", cursor: "help" }} />}
                          </>
                        ),
                        err: `m_${f.key}`,
                        children: (
                          <div className={S.withUnit}>
                            <input
                              id={`m-${f.key}`}
                              type="number"
                              inputMode="decimal"
                              min="0"
                              step="0.1"
                              value={values[f.key] ?? ""}
                              onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
                            />
                            <span>{unit}</span>
                          </div>
                        ),
                      })}
                      </div>
                    ))}
                  </div>

                  {custom.map((row) => (
                    <div key={row.key} className={`ul-wq${errors[`c_${row.key}`] ? " ul-wq--error" : ""}`}>
                      <div className={S.customRow}>
                        <input
                          type="text"
                          placeholder="Name, e.g. Wrist"
                          aria-label="Measurement name"
                          value={row.name}
                          onChange={(e) => setCustom((rows) => rows.map((r) => (r.key === row.key ? { ...r, name: e.target.value } : r)))}
                        />
                        <div className={S.withUnit}>
                          <input
                            type="number"
                            inputMode="decimal"
                            min="0"
                            step="0.1"
                            aria-label="Value"
                            value={row.value}
                            onChange={(e) => setCustom((rows) => rows.map((r) => (r.key === row.key ? { ...r, value: e.target.value } : r)))}
                          />
                          <span>{unit}</span>
                        </div>
                        <button
                          type="button"
                          className={S.iconBtn}
                          aria-label="Remove this measurement"
                          onClick={() => setCustom((rows) => rows.filter((r) => r.key !== row.key))}
                        >
                          <i className="bi bi-x-lg" />
                        </button>
                      </div>
                      {errors[`c_${row.key}`] && <p className="ul-wq-err">{errors[`c_${row.key}`]}</p>}
                    </div>
                  ))}

                  <div>
                    <button type="button" className={S.linkBtn} onClick={() => setCustom((rows) => [...rows, { key: Date.now(), name: "", value: "" }])}>
                      <i className="bi bi-plus-lg" /> Add another measurement
                    </button>
                  </div>
                </>
              )}

              {method === "upload" && (
                <>
                  {Q({
                    id: "m-paste",
                    label: "Paste your measurements",
                    err: "upload",
                    children: (
                      <textarea id="m-paste" placeholder={"e.g.\nChest 102cm\nWaist 86cm\nSleeve 64cm"} value={pasted} onChange={(e) => setPasted(e.target.value)} />
                    ),
                  })}

                  <div className="ul-wq">
                    <span className="ul-wq-label">Or upload a photo or file</span>
                    <div
                      className={`${S.drop} ${dragOver ? S.dropOn : ""}`}
                      role="button"
                      tabIndex={0}
                      onClick={() => fileInput.current?.click()}
                      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && fileInput.current?.click()}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragOver(true);
                      }}
                      onDragLeave={() => setDragOver(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setDragOver(false);
                        addFiles(e.dataTransfer.files);
                      }}
                    >
                      <i className="bi bi-cloud-arrow-up" />
                      <b>Click or drag files here</b>
                      <span className={S.muted}>
                        JPG, PNG or PDF · up to {MAX_FILES} files, {MAX_FILE_MB}MB each
                      </span>
                      <input
                        ref={fileInput}
                        type="file"
                        accept="image/*,.pdf"
                        multiple
                        hidden
                        onChange={(e) => {
                          addFiles(e.target.files);
                          e.target.value = "";
                        }}
                      />
                    </div>
                    {errors.files && <p className="ul-wq-err">{errors.files}</p>}
                  </div>

                  {files.length > 0 && (
                    <ul className={S.files}>
                      {files.map((f, i) => (
                        <li key={`${f.name}-${i}`}>
                          <i className={`bi ${f.type === "application/pdf" ? "bi-file-earmark-pdf" : "bi-file-earmark-image"}`} />
                          <span>{f.name}</span>
                          <small className={S.muted}>{(f.size / 1024 / 1024).toFixed(1)}MB</small>
                          <button
                            type="button"
                            className={S.iconBtn}
                            style={{ width: 34, height: 34 }}
                            aria-label={`Remove ${f.name}`}
                            onClick={() => setFiles((list) => list.filter((_, j) => j !== i))}
                          >
                            <i className="bi bi-x-lg" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              )}

              {method === "fitting" && (
                <>
                  <div className="ul-wq">
                    <span className="ul-wq-label">Fitting type</span>
                    <div className={S.fabrics} role="radiogroup" aria-label="Fitting type">
                      {(
                        [
                          ["in-person", "In person", "At our studio in Lagos"],
                          ["video", "Video call", "We guide you while you measure"],
                        ] as const
                      ).map(([id, title, note]) => (
                        <label key={id} className={`ul-opt ${S.fabric}${fittingType === id ? " is-on" : ""}`}>
                          <input type="radio" name="fitting" checked={fittingType === id} onChange={() => setFittingType(id)} />
                          <span className={S.fabricTxt}>
                            <b>{title}</b>
                            <small>{note}</small>
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>
                  <div className={S.formGrid}>
                    {Q({
                      id: "m-fitdate",
                      label: "Preferred date",
                      err: "fittingDate",
                      children: <input id="m-fitdate" type="date" min={today} value={fittingDate} onChange={(e) => setFittingDate(e.target.value)} />,
                    })}
                  </div>
                </>
              )}
            </>
          )}

          {/* ---------------- 3. details ---------------- */}
          {step === 2 && (
            <>
              {user && <p className={`${S.muted} m-0`}>Signed in as {user.email}. We&apos;ve filled in what we know.</p>}
              <div className={S.formGrid}>
                {Q({
                  id: "d-name",
                  label: "Full name",
                  err: "name",
                  children: <input id="d-name" type="text" autoComplete="name" value={fullName} onChange={(e) => setName(e.target.value)} />,
                })}
                {Q({
                  id: "d-email",
                  label: "Email",
                  err: "email",
                  children: <input id="d-email" type="email" autoComplete="email" value={emailValue} onChange={(e) => setEmail(e.target.value)} />,
                })}
                {Q({
                  id: "d-phone",
                  label: "Phone / WhatsApp",
                  err: "phone",
                  children: <input id="d-phone" type="tel" autoComplete="tel" placeholder="+234…" value={phone} onChange={(e) => setPhone(e.target.value)} />,
                })}
                {Q({
                  id: "d-city",
                  label: "City (optional)",
                  children: <input id="d-city" type="text" autoComplete="address-level2" value={city} onChange={(e) => setCity(e.target.value)} />,
                })}
              </div>

              <div className="ul-wq">
                <span className="ul-wq-label">Best way to reach you</span>
                <div className={S.fabrics} role="radiogroup" aria-label="Best way to reach you">
                  {(
                    [
                      ["whatsapp", "WhatsApp"],
                      ["call", "Phone call"],
                      ["email", "Email"],
                    ] as const
                  ).map(([id, label]) => (
                    <label key={id} className={`ul-opt${contactBy === id ? " is-on" : ""}`}>
                      <input type="radio" name="contact" checked={contactBy === id} onChange={() => setContactBy(id)} />
                      <span className="txt">{label}</span>
                    </label>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* ---------------- 4. review ---------------- */}
          {step === 3 && fabric && (
            <>
              <div className={S.review}>
                <div className={S.reviewBlock}>
                  <div className={S.reviewHead}>
                    <h3>Outfit</h3>
                    <button type="button" className={S.linkBtn} onClick={() => goTo(0)}>
                      Edit
                    </button>
                  </div>
                  <div className={S.reviewList}>
                    <span>
                      <b>{outfit.name}</b>
                    </span>
                    <span>
                      Fabric: <b>{fabric.name}</b>
                    </span>
                    <span>
                      Estimate: <b>{naira(fabric.price)}</b>
                    </span>
                    {neededBy && (
                      <span>
                        Needed by: <b>{fmtDate(neededBy)}</b>
                      </span>
                    )}
                  </div>
                  {notes && <p className={`${S.muted} mt-2 mb-0`}>“{notes}”</p>}
                </div>

                <div className={S.reviewBlock}>
                  <div className={S.reviewHead}>
                    <h3>Measurements</h3>
                    <button type="button" className={S.linkBtn} onClick={() => goTo(1)}>
                      Edit
                    </button>
                  </div>
                  <div className={S.reviewList}>
                    {method === "enter" && (
                      <>
                        {fields.map((f) => (
                          <span key={f.key}>
                            {f.label}: <b>{values[f.key]} {unit}</b>
                          </span>
                        ))}
                        {custom
                          .filter((r) => r.name.trim())
                          .map((r) => (
                            <span key={r.key}>
                              {r.name}: <b>{r.value} {unit}</b>
                            </span>
                          ))}
                      </>
                    )}
                    {method === "upload" && (
                      <>
                        {pasted.trim() && (
                          <span>
                            Pasted: <b>{pasted.trim().split("\n").length} lines</b>
                          </span>
                        )}
                        {files.length > 0 && (
                          <span>
                            Files: <b>{files.map((f) => f.name).join(", ")}</b>
                          </span>
                        )}
                      </>
                    )}
                    {method === "fitting" && (
                      <>
                        <span>
                          Fitting: <b>{fittingType === "video" ? "Video call" : "In person"}</b>
                        </span>
                        <span>
                          Preferred date: <b>{fmtDate(fittingDate)}</b>
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className={S.reviewBlock}>
                  <div className={S.reviewHead}>
                    <h3>Your details</h3>
                    <button type="button" className={S.linkBtn} onClick={() => goTo(2)}>
                      Edit
                    </button>
                  </div>
                  <div className={S.reviewList}>
                    <span>
                      <b>{fullName}</b>
                    </span>
                    <span>{emailValue}</span>
                    <span>{phone}</span>
                    {city && <span>{city}</span>}
                  </div>
                </div>
              </div>

              <div className={`ul-wq${errors.agreed ? " ul-wq--error" : ""}`}>
                <label className={S.check}>
                  <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
                  <span>I understand that payment and delivery are arranged with Koje after I place this order.</span>
                </label>
                {errors.agreed && <p className="ul-wq-err">{errors.agreed}</p>}
              </div>
            </>
          )}
        </div>

        <div className="ul-wz-nav">
          {step > 0 ? (
            <button type="button" className="ul-wz-back" onClick={() => goTo(step - 1)}>
              <i className="bi bi-chevron-left" /> Back
            </button>
          ) : (
            <span />
          )}
          {step < STEPS.length - 1 ? (
            <button type="button" className="ul-btn" onClick={next}>
              <i className="flaticon-fast-forward-double-right-arrows-symbol" /> Continue
            </button>
          ) : (
            <button type="submit" className="ul-btn" disabled={submitting}>
              <i className="bi bi-check-lg" /> {submitting ? "Sending…" : "Place Order"}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
