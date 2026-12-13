"use client";

/* eslint-disable @next/next/no-img-element -- outfit photos come from the API */

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "@/components/layout/siteLink";
import { useAuth } from "@/components/providers/authProvider";
import { ORIGINALS_BASE, outfitHref } from "@/data/originals";
import { ApiError, imageUrl, originalsBulk, type OriginalsBulkKind, type OriginalsBulkOptions, type OriginalsBulkSizing, type OriginalsOutfit } from "@/utils/api";
import { OriginalsError, OriginalsLoading } from "./originalsState";
import { useOutfit } from "./useOriginals";
import { BULK_TYPE_EVENT } from "./bulkTiles";
import S from "./originals.module.css";

/**
 * The bulk order quote request (group outfits, aso-ebi, staff wear, uniforms), on the same wizard layout as
 * the outfit order: organisation → what you need → sizes → check and send.
 */

/** The wording that differs between the Uniforms and Bulk Order pages. */
const COPY: Record<
  OriginalsBulkKind,
  {
    steps: { title: string; sub: string }[];
    eyebrow: string;
    asideTitle: string;
    asideBody: string;
    asideImage: string;
    asideIcon: string;
    orgLabel: string;
    orgPlaceholder: string;
    typeLabel: string;
    coloursPlaceholder: string;
    budgetPlaceholder: string;
    fabricPlaceholder: string;
    filesLabel: string;
    filesHint: string;
    filesAccept: string;
    notesPlaceholder: string;
    sheetNote: string;
    visitNote: string;
  }
> = {
  uniforms: {
    steps: [
      { title: "Who it's for", sub: "Your school, company or organisation, and how we reach you." },
      { title: "What you need", sub: "The pieces, how many, and anything we should know about the look." },
      { title: "Sizes", sub: "Give us the sizes now, send a staff or student list, or we come and measure." },
      { title: "Check and send", sub: "Make sure everything looks right. We reply with a quote." },
    ],
    eyebrow: "Uniform Request",
    asideTitle: "Uniforms",
    asideBody: "Uniforms for schools, companies, hotels, hospitals and churches, made by the Koje Originals team.",
    asideImage: "/images/i/ko4.jpg",
    asideIcon: "bi-person-badge",
    orgLabel: "School, company or organisation name",
    orgPlaceholder: "e.g. Bright Stars School",
    typeLabel: "What kind of organisation?",
    coloursPlaceholder: "e.g. Navy and white, our school colours",
    budgetPlaceholder: "e.g. ₦15,000 per set",
    fabricPlaceholder: "e.g. Breathable cotton for hot classrooms, easy-iron for staff shirts",
    filesLabel: "Photos of the uniform you want (optional)",
    filesHint: "JPG, PNG or PDF",
    filesAccept: "image/*,.pdf",
    notesPlaceholder: "e.g. Different styles for staff and management, a repeat order each term",
    sheetNote: "A spreadsheet, PDF or photo of names and sizes",
    visitNote: "We visit and measure each person",
  },
  production: {
    steps: [
      { title: "Who it's for", sub: "Your brand, business or group, and how we reach you." },
      { title: "What you need made", sub: "The pieces, how many, and your designs or references." },
      { title: "Sizes", sub: "Your size run, a size list, or we come and measure your group." },
      { title: "Check and send", sub: "Make sure everything looks right. We reply with a quote." },
    ],
    eyebrow: "Bulk Order Request",
    asideTitle: "Bulk Order",
    asideBody: "Your designs made in bulk for retail, and matching outfits for groups, by the Koje Originals team.",
    asideImage: "/images/i/k008.jpg",
    asideIcon: "bi-boxes",
    orgLabel: "Brand, business or group name",
    orgPlaceholder: "e.g. Adire House, or Ada & Tunde's wedding",
    typeLabel: "What best describes you?",
    coloursPlaceholder: "e.g. Earth tones, our brand colours",
    budgetPlaceholder: "e.g. ₦12,000 per piece",
    fabricPlaceholder: "e.g. Adire cotton, Ankara, linen. Tell us if you will supply the fabric",
    filesLabel: "Your designs, tech pack or reference photos (optional)",
    filesHint: "JPG, PNG, PDF, AI, PSD or ZIP",
    filesAccept: "image/*,.pdf,.ai,.psd,.zip",
    notesPlaceholder: "e.g. Labels and packaging, repeat runs each season, a launch date",
    sheetNote: "A spreadsheet, PDF or photo of sizes, or names and sizes",
    visitNote: "For groups: we visit and measure each person",
  },
};

const MAX_FILE_MB = 10;

const sizingFor = (kind: OriginalsBulkKind): { id: OriginalsBulkSizing; label: string; note: string }[] => [
  { id: "breakdown", label: "I know the sizes", note: "e.g. 20 Small, 40 Medium, 15 Large" },
  { id: "sheet", label: "Upload a size list", note: COPY[kind].sheetNote },
  { id: "visit", label: "Come and measure us", note: COPY[kind].visitNote },
];

const SIZE_PRESETS = ["XS", "S", "M", "L", "XL", "XXL"];

type SizeRow = { key: number; size: string; quantity: string };

const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
const fmtDate = (d: string) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

function stepOfField(key: string): number {
  if (["organisation", "org_type", "contact_name", "email", "phone", "city", "contact_by"].includes(key)) return 0;
  if (key.startsWith("size_breakdown") || key.startsWith("sheet") || key === "sizing_method") return 2;
  return 1;
}

/** Loads the form's choices, then shows the wizard. */
export default function BulkRequestForm({
  kind,
  initialType,
  outfitSlug,
}: {
  kind: OriginalsBulkKind;
  initialType?: string;
  outfitSlug?: string;
}) {
  const [options, setOptions] = useState<OriginalsBulkOptions | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setError(null);
    originalsBulk
      .options(kind)
      .then(setOptions)
      .catch((e) => setError(e instanceof ApiError ? e.message : "We could not load this form right now."));
  }, [kind]);

  useEffect(() => {
    const id = setTimeout(load, 0);
    return () => clearTimeout(id);
  }, [load]);

  if (error) return <OriginalsError message={error} retry={load} />;
  if (!options) return <OriginalsLoading label="Loading the request form…" />;
  return (
    <BulkWizard
      kind={kind}
      options={options}
      initialType={initialType && initialType in options.org_types ? initialType : ""}
      outfitSlug={outfitSlug}
    />
  );
}

/** A file drop zone with its own list. */
function FilePicker({
  label,
  hint,
  accept,
  max,
  files,
  onChange,
  error,
}: {
  label: string;
  hint: string;
  accept: string;
  max: number;
  files: File[];
  onChange: (files: File[]) => void;
  error?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [tooBig, setTooBig] = useState("");

  const add = (list: FileList | null) => {
    if (!list) return;
    const limit = MAX_FILE_MB * 1024 * 1024;
    const incoming = Array.from(list);
    const big = incoming.filter((f) => f.size > limit);
    setTooBig(big.length ? `${big.map((f) => f.name).join(", ")} is over ${MAX_FILE_MB}MB.` : "");
    onChange([...files, ...incoming.filter((f) => f.size <= limit)].slice(0, max));
  };

  return (
    <div className={`ul-wq${error ? " ul-wq--error" : ""}`}>
      <span className="ul-wq-label">{label}</span>
      {files.length < max && (
        <div
          className={`${S.drop} ${over ? S.dropOn : ""}`}
          role="button"
          tabIndex={0}
          onClick={() => input.current?.click()}
          onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && input.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setOver(false);
            add(e.dataTransfer.files);
          }}
        >
          <i className="bi bi-cloud-arrow-up" />
          <b>Click or drag files here</b>
          <span className={S.muted}>
            {hint} · up to {max} file{max === 1 ? "" : "s"}, {MAX_FILE_MB}MB each
          </span>
          <input
            ref={input}
            type="file"
            accept={accept}
            multiple={max > 1}
            hidden
            onChange={(e) => {
              add(e.target.files);
              e.target.value = "";
            }}
          />
        </div>
      )}
      {(tooBig || error) && <p className="ul-wq-err">{error || tooBig}</p>}
      {files.length > 0 && (
        <ul className={S.files}>
          {files.map((f, i) => (
            <li key={`${f.name}-${i}`}>
              <i className="bi bi-paperclip" />
              <span>{f.name}</span>
              <small className={S.muted}>{(f.size / 1024 / 1024).toFixed(1)}MB</small>
              <button
                type="button"
                className={S.iconBtn}
                style={{ width: 34, height: 34 }}
                aria-label={`Remove ${f.name}`}
                onClick={() => onChange(files.filter((_, j) => j !== i))}
              >
                <i className="bi bi-x-lg" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function BulkWizard({
  kind,
  options,
  initialType,
  outfitSlug,
}: {
  kind: OriginalsBulkKind;
  options: OriginalsBulkOptions;
  initialType: string;
  outfitSlug?: string;
}) {
  const copy = COPY[kind];
  const STEPS = copy.steps;
  const SIZING = sizingFor(kind);
  const { user } = useAuth();
  // A design picked from the collection ("Ordering for a group?" on an outfit page).
  const picked = useOutfit(outfitSlug ?? "");
  const [keepOutfit, setKeepOutfit] = useState(true);
  const outfit: OriginalsOutfit | null = outfitSlug && keepOutfit ? picked.data : null;
  const topRef = useRef<HTMLDivElement>(null);
  const orgTypes = Object.entries(options.org_types);

  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [reference, setReference] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // 1 — who it's for
  const [organisation, setOrganisation] = useState("");
  const [orgType, setOrgType] = useState(initialType);

  // A "What We Make" tile was clicked: pick its type and show the first step.
  useEffect(() => {
    const pick = (e: Event) => {
      const type = (e as CustomEvent<string>).detail;
      if (!(type in options.org_types)) return;
      setOrgType(type);
      setStep(0);
      setErrors({});
    };
    window.addEventListener(BULK_TYPE_EVENT, pick);
    return () => window.removeEventListener(BULK_TYPE_EVENT, pick);
  }, [options.org_types]);
  const [name, setName] = useState<string | undefined>();
  const [email, setEmail] = useState<string | undefined>();
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [contactBy, setContactBy] = useState<"whatsapp" | "call" | "email">("whatsapp");

  // 2 — what you need
  const [items, setItems] = useState<string[]>([]);
  const [quantity, setQuantity] = useState("");
  const [deadline, setDeadline] = useState("");
  const [budget, setBudget] = useState("");
  const [colours, setColours] = useState("");
  const [fabric, setFabric] = useState("");
  const [branding, setBranding] = useState(false);
  const [logo, setLogo] = useState<File[]>([]);
  const [references, setReferences] = useState<File[]>([]);
  const [notes, setNotes] = useState("");

  // 3 — sizes
  const [sizing, setSizing] = useState<OriginalsBulkSizing>("breakdown");
  const [rows, setRows] = useState<SizeRow[]>(() => ["S", "M", "L"].map((size, i) => ({ key: i, size, quantity: "" })));
  const [sheet, setSheet] = useState<File[]>([]);

  // 4
  const [agreed, setAgreed] = useState(false);

  const contactName = name ?? user?.name ?? "";
  const emailValue = email ?? user?.email ?? "";
  const today = new Date().toISOString().slice(0, 10);
  const qty = parseInt(quantity, 10) || 0;
  const filledRows = rows.filter((r) => r.size.trim() && parseInt(r.quantity, 10) > 0);
  const sizeTotal = filledRows.reduce((s, r) => s + parseInt(r.quantity, 10), 0);
  const orgLabel = options.org_types[orgType];

  const scrollTop = () =>
    requestAnimationFrame(() => topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));

  function validate(s: number) {
    const e: Record<string, string> = {};
    if (s === 0) {
      if (!organisation.trim()) e.organisation = "Enter the name of your organisation or group.";
      if (!orgType) e.org_type = "Choose one.";
      if (!contactName.trim()) e.contact_name = "Enter your name.";
      if (!isEmail(emailValue.trim())) e.email = "Enter a valid email address.";
      if (phone.replace(/\D/g, "").length < 7) e.phone = "Enter a phone number we can reach you on.";
    }
    if (s === 1) {
      if (!items.length) e.items = "Choose at least one item.";
      if (qty < options.min_quantity) e.quantity = `We take bulk orders from ${options.min_quantity} pieces.`;
    }
    if (s === 2) {
      if (sizing === "breakdown") {
        if (!filledRows.length) e.size_breakdown = "Add at least one size and how many.";
        rows.forEach((r) => {
          if (r.size.trim() && r.quantity && !(parseInt(r.quantity, 10) > 0)) e[`row_${r.key}`] = "Add a number";
        });
      }
      if (sizing === "sheet" && !sheet.length) e.sheet = "Upload your size list, or choose another option.";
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
    if (!validate(3) || submitting) return;

    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await originalsBulk.submit({
        kind,
        organisation: organisation.trim(),
        org_type: orgType,
        contact_name: contactName.trim(),
        email: emailValue.trim(),
        phone: phone.trim(),
        city: city.trim() || undefined,
        contact_by: contactBy,
        items,
        quantity: qty,
        sizing_method: sizing,
        size_breakdown:
          sizing === "breakdown"
            ? filledRows.map((r) => ({ size: r.size.trim(), quantity: parseInt(r.quantity, 10) }))
            : undefined,
        deadline: deadline || undefined,
        budget: budget.trim() || undefined,
        fabric_preference: fabric.trim() || undefined,
        colours: colours.trim() || undefined,
        needs_branding: branding,
        notes:
          [outfit ? `Design from the collection: ${outfit.name} (${outfit.slug})` : "", notes.trim()]
            .filter(Boolean)
            .join("\n\n") || undefined,
        logo: branding ? logo : [],
        references,
        sheet: sizing === "sheet" ? sheet : [],
      });
      setReference(res.data.reference);
      scrollTop();
    } catch (err) {
      if (err instanceof ApiError && err.errors) {
        const mapped: Record<string, string> = {};
        let first = STEPS.length - 1;
        for (const [key, msgs] of Object.entries(err.errors)) {
          const local = key.startsWith("items")
            ? "items"
            : key.startsWith("size_breakdown")
              ? "size_breakdown"
              : key.startsWith("sheet")
                ? "sheet"
                : key.startsWith("logo")
                  ? "logo"
                  : key.startsWith("references")
                    ? "references"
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
        <h2>Thank you, {contactName.split(" ")[0]}! Your request is in.</h2>
        <p>Keep this reference for any questions about your request.</p>
        <div className={S.ref}>{reference}</div>
        <ol className={S.nextList}>
          <li>
            We review your request and contact you by{" "}
            {contactBy === "whatsapp" ? "WhatsApp" : contactBy === "call" ? "phone" : "email"} within 2 working days.
          </li>
          <li>We send you a quote, with fabric options and timing.</li>
          <li>We make a sample for you to approve.</li>
          <li>Once the sample is approved and paid for, we produce and deliver the full order.</li>
        </ol>
        <div className="d-flex flex-wrap gap-3 justify-content-center">
          <Link href={ORIGINALS_BASE} className="ul-btn">
            <i className="flaticon-fast-forward-double-right-arrows-symbol" /> Back to Koje Originals
          </Link>
        </div>
      </div>
    );
  }

  /* ------------------------------------------------------------------ form */

  return (
    <div ref={topRef} className="ul-wz" style={{ scrollMarginTop: 140 }}>
      <aside className={`ul-wz-aside ${S.aside}`} style={{ "--wz-bg": `url("${copy.asideImage}")` } as React.CSSProperties}>
        <div>
          <div className="ul-wz-aside-icon">
            <i className={`bi ${copy.asideIcon}`} />
          </div>
          <h2 className="ul-wz-aside-title">{copy.asideTitle}</h2>
          <p className="ul-wz-aside-body">
            {copy.asideBody}
          </p>
          <div className={S.summary}>
            <div>
              <span>For</span>
              <span>{organisation.trim() || "—"}</span>
            </div>
            {orgLabel && (
              <div>
                <span>Type</span>
                <span>{orgLabel}</span>
              </div>
            )}
            {outfit && (
              <div>
                <span>Design</span>
                <span>{outfit.name}</span>
              </div>
            )}
            {items.length > 0 && (
              <div>
                <span>Items</span>
                <span>{items.join(", ")}</span>
              </div>
            )}
            {qty > 0 && (
              <div>
                <span>Quantity</span>
                <span>{qty.toLocaleString()} pieces</span>
              </div>
            )}
          </div>
        </div>
        <div className="ul-wz-aside-note">
          <i className="bi bi-quote" />
          <p>No payment now. We send you a quote first, then a sample to approve before we make the full order.</p>
        </div>
      </aside>

      <form className={`ul-wz-main ${S.form}`} onSubmit={submit} noValidate>
        {submitError && (
          <div className="ul-wizard-error" role="alert">
            {submitError}
          </div>
        )}

        <div className="ul-wz-head">
          <p className="ul-wz-eyebrow">
            Step {step + 1} of {STEPS.length} — {copy.eyebrow}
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
          {/* ---------------- 1. about you ---------------- */}
          {step === 0 && (
            <>
              {Q({
                id: "b-org",
                label: copy.orgLabel,
                err: "organisation",
                children: (
                  <input
                    id="b-org"
                    type="text"
                    autoComplete="organization"
                    placeholder={copy.orgPlaceholder}
                    value={organisation}
                    onChange={(e) => setOrganisation(e.target.value)}
                  />
                ),
              })}

              {Q({
                label: copy.typeLabel,
                err: "org_type",
                children: (
                  <div className={S.fabrics} role="radiogroup" aria-label="Type of organisation">
                    {orgTypes.map(([id, label]) => (
                      <label key={id} className={`ul-opt${orgType === id ? " is-on" : ""}`}>
                        <input type="radio" name="org_type" checked={orgType === id} onChange={() => setOrgType(id)} />
                        <span className="txt">{label}</span>
                      </label>
                    ))}
                  </div>
                ),
              })}

              {user && <p className={`${S.muted} m-0`}>Signed in as {user.email}. We&apos;ve filled in what we know.</p>}
              <div className={S.formGrid}>
                {Q({
                  id: "b-name",
                  label: "Your name",
                  err: "contact_name",
                  children: <input id="b-name" type="text" autoComplete="name" value={contactName} onChange={(e) => setName(e.target.value)} />,
                })}
                {Q({
                  id: "b-email",
                  label: "Email",
                  err: "email",
                  children: <input id="b-email" type="email" autoComplete="email" value={emailValue} onChange={(e) => setEmail(e.target.value)} />,
                })}
                {Q({
                  id: "b-phone",
                  label: "Phone / WhatsApp",
                  err: "phone",
                  children: <input id="b-phone" type="tel" autoComplete="tel" placeholder="+234…" value={phone} onChange={(e) => setPhone(e.target.value)} />,
                })}
                {Q({
                  id: "b-city",
                  label: "City (optional)",
                  children: <input id="b-city" type="text" autoComplete="address-level2" value={city} onChange={(e) => setCity(e.target.value)} />,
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

          {/* ---------------- 2. what you need ---------------- */}
          {step === 1 && (
            <>
              {outfit && (
                <div className={S.bulkOutfit}>
                  <img src={imageUrl(outfit.images[0] ?? null)} alt="" />
                  <div>
                    <b>{outfit.name}</b>
                    <span className={S.muted}>
                      The design from our collection you&apos;d like for your group.{" "}
                      <Link href={outfitHref(outfit.slug)}>View it</Link>
                    </span>
                  </div>
                  <button type="button" className={S.iconBtn} aria-label="Don't base the order on this design" onClick={() => setKeepOutfit(false)}>
                    <i className="bi bi-x-lg" />
                  </button>
                </div>
              )}
              {Q({
                label: "Items you need (choose all that apply)",
                err: "items",
                children: (
                  <div className={S.fabrics} role="group" aria-label="Items">
                    {options.items.map((item) => {
                      const on = items.includes(item);
                      return (
                        <label key={item} className={`ul-opt${on ? " is-on" : ""}`}>
                          <input
                            type="checkbox"
                            checked={on}
                            onChange={() => setItems((list) => (on ? list.filter((x) => x !== item) : [...list, item]))}
                          />
                          <span className="txt">{item}</span>
                        </label>
                      );
                    })}
                  </div>
                ),
              })}

              <div className={S.formGrid}>
                {Q({
                  id: "b-qty",
                  label: "Total number of pieces",
                  err: "quantity",
                  children: (
                    <input
                      id="b-qty"
                      type="number"
                      inputMode="numeric"
                      min={options.min_quantity}
                      placeholder={`At least ${options.min_quantity}`}
                      value={quantity}
                      onChange={(e) => setQuantity(e.target.value)}
                    />
                  ),
                })}
                {Q({
                  id: "b-deadline",
                  label: "Needed by (optional)",
                  err: "deadline",
                  children: <input id="b-deadline" type="date" min={today} value={deadline} onChange={(e) => setDeadline(e.target.value)} />,
                })}
                {Q({
                  id: "b-colours",
                  label: "Colours (optional)",
                  children: <input id="b-colours" type="text" placeholder={copy.coloursPlaceholder} value={colours} onChange={(e) => setColours(e.target.value)} />,
                })}
                {Q({
                  id: "b-budget",
                  label: "Budget (optional)",
                  children: <input id="b-budget" type="text" placeholder={copy.budgetPlaceholder} value={budget} onChange={(e) => setBudget(e.target.value)} />,
                })}
                {Q({
                  id: "b-fabric",
                  label: "Fabric preference (optional)",
                  className: S.full,
                  children: (
                    <textarea
                      id="b-fabric"
                      placeholder={copy.fabricPlaceholder}
                      value={fabric}
                      onChange={(e) => setFabric(e.target.value)}
                    />
                  ),
                })}
              </div>

              <div className="ul-wq">
                <label className={S.check}>
                  <input type="checkbox" checked={branding} onChange={(e) => setBranding(e.target.checked)} />
                  <span>Add our logo or name (embroidery or print)</span>
                </label>
              </div>

              {branding && (
                <FilePicker
                  label="Your logo (optional now, you can send it later)"
                  hint="PNG, JPG, SVG, PDF or AI"
                  accept="image/*,.pdf,.svg,.ai,.eps"
                  max={2}
                  files={logo}
                  onChange={setLogo}
                  error={errors.logo}
                />
              )}

              <FilePicker
                label={copy.filesLabel}
                hint={copy.filesHint}
                accept={copy.filesAccept}
                max={6}
                files={references}
                onChange={setReferences}
                error={errors.references}
              />

              {Q({
                id: "b-notes",
                label: "Anything else? (optional)",
                children: (
                  <textarea
                    id="b-notes"
                    placeholder={copy.notesPlaceholder}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                ),
              })}
            </>
          )}

          {/* ---------------- 3. sizes ---------------- */}
          {step === 2 && (
            <>
              <div className={S.fabrics} role="radiogroup" aria-label="How to give us sizes">
                {SIZING.map((m) => (
                  <label key={m.id} className={`ul-opt ${S.fabric}${sizing === m.id ? " is-on" : ""}`}>
                    <input type="radio" name="sizing" checked={sizing === m.id} onChange={() => setSizing(m.id)} />
                    <span className={S.fabricTxt}>
                      <b>{m.label}</b>
                      <small>{m.note}</small>
                    </span>
                  </label>
                ))}
              </div>

              {sizing === "breakdown" && (
                <div className={`ul-wq${errors.size_breakdown ? " ul-wq--error" : ""}`}>
                  <span className="ul-wq-label">Sizes and how many of each</span>
                  <div className="d-grid gap-2">
                    {rows.map((r) => (
                      <div key={r.key}>
                        <div className={S.customRow}>
                          <input
                            aria-label="Size"
                            list="bulk-sizes"
                            placeholder="Size, e.g. M or Age 8"
                            value={r.size}
                            onChange={(e) => setRows((all) => all.map((x) => (x.key === r.key ? { ...x, size: e.target.value } : x)))}
                          />
                          <input
                            aria-label={`How many in ${r.size || "this size"}`}
                            type="number"
                            inputMode="numeric"
                            min={1}
                            placeholder="How many"
                            value={r.quantity}
                            onChange={(e) => setRows((all) => all.map((x) => (x.key === r.key ? { ...x, quantity: e.target.value } : x)))}
                          />
                          <button
                            type="button"
                            className={S.iconBtn}
                            aria-label="Remove this size"
                            disabled={rows.length === 1}
                            onClick={() => setRows((all) => all.filter((x) => x.key !== r.key))}
                          >
                            <i className="bi bi-x-lg" />
                          </button>
                        </div>
                        {errors[`row_${r.key}`] && <p className="ul-wq-err">{errors[`row_${r.key}`]}</p>}
                      </div>
                    ))}
                  </div>
                  <datalist id="bulk-sizes">
                    {SIZE_PRESETS.map((s) => (
                      <option key={s} value={s} />
                    ))}
                  </datalist>
                  {rows.length < 20 && (
                    <button
                      type="button"
                      className={S.linkBtn}
                      onClick={() => setRows((all) => [...all, { key: Date.now(), size: "", quantity: "" }])}
                    >
                      <i className="bi bi-plus-lg" /> Add another size
                    </button>
                  )}
                  <p className={`${S.muted} m-0`}>
                    Total: <b>{sizeTotal.toLocaleString()}</b>
                    {qty > 0 && sizeTotal !== qty && ` (you said ${qty.toLocaleString()} pieces in total — that's fine, we'll confirm with you)`}
                  </p>
                  {errors.size_breakdown && <p className="ul-wq-err">{errors.size_breakdown}</p>}
                </div>
              )}

              {sizing === "sheet" && (
                <FilePicker
                  label="Your size list"
                  hint="Excel, CSV, PDF, Word or a photo"
                  accept=".xlsx,.xls,.csv,.pdf,.doc,.docx,image/*"
                  max={3}
                  files={sheet}
                  onChange={setSheet}
                  error={errors.sheet}
                />
              )}

              {sizing === "visit" && (
                <p className={`${S.muted} m-0`}>
                  We&apos;ll agree a date and place with you when we call, and include the visit in your quote.
                </p>
              )}
            </>
          )}

          {/* ---------------- 4. review ---------------- */}
          {step === 3 && (
            <>
              <div className={S.review}>
                <div className={S.reviewBlock}>
                  <div className={S.reviewHead}>
                    <h3>Who it&rsquo;s for</h3>
                    <button type="button" className={S.linkBtn} onClick={() => goTo(0)}>
                      Edit
                    </button>
                  </div>
                  <div className={S.reviewList}>
                    <span>
                      <b>{organisation}</b> ({orgLabel})
                    </span>
                    <span>{contactName}</span>
                    <span>{emailValue}</span>
                    <span>{phone}</span>
                    {city && <span>{city}</span>}
                  </div>
                </div>

                <div className={S.reviewBlock}>
                  <div className={S.reviewHead}>
                    <h3>What you need</h3>
                    <button type="button" className={S.linkBtn} onClick={() => goTo(1)}>
                      Edit
                    </button>
                  </div>
                  <div className={S.reviewList}>
                    {outfit && (
                      <span>
                        Design: <b>{outfit.name}</b>
                      </span>
                    )}
                    <span>
                      Items: <b>{items.join(", ")}</b>
                    </span>
                    <span>
                      Quantity: <b>{qty.toLocaleString()} pieces</b>
                    </span>
                    {deadline && (
                      <span>
                        Needed by: <b>{fmtDate(deadline)}</b>
                      </span>
                    )}
                    {colours && (
                      <span>
                        Colours: <b>{colours}</b>
                      </span>
                    )}
                    {budget && (
                      <span>
                        Budget: <b>{budget}</b>
                      </span>
                    )}
                    {branding && (
                      <span>
                        Logo / branding: <b>Yes{logo.length ? `, ${logo.length} file${logo.length > 1 ? "s" : ""}` : ""}</b>
                      </span>
                    )}
                    {references.length > 0 && (
                      <span>
                        Reference photos: <b>{references.length}</b>
                      </span>
                    )}
                  </div>
                </div>

                <div className={S.reviewBlock}>
                  <div className={S.reviewHead}>
                    <h3>Sizes</h3>
                    <button type="button" className={S.linkBtn} onClick={() => goTo(2)}>
                      Edit
                    </button>
                  </div>
                  <div className={S.reviewList}>
                    {sizing === "breakdown" &&
                      filledRows.map((r) => (
                        <span key={r.key}>
                          {r.size}: <b>{parseInt(r.quantity, 10).toLocaleString()}</b>
                        </span>
                      ))}
                    {sizing === "sheet" && (
                      <span>
                        Size list: <b>{sheet.map((f) => f.name).join(", ")}</b>
                      </span>
                    )}
                    {sizing === "visit" && <span>We come and measure your team</span>}
                  </div>
                </div>
              </div>

              <div className={`ul-wq${errors.agreed ? " ul-wq--error" : ""}`}>
                <label className={S.check}>
                  <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
                  <span>I understand Koje will contact me with a quote, and nothing is charged until I approve it.</span>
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
              <i className="bi bi-check-lg" /> {submitting ? "Sending…" : "Send Request"}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
