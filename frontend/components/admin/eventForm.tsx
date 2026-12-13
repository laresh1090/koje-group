"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  admin,
  ApiError,
  imageUrl,
  type EventItem,
  type EventType,
  type PerEventFormKind,
} from "@/utils/api";
import { successToast, errorAlert } from "@/utils/alert";
import { parseEventDate } from "@/utils/format";
import AdminSwitch from "./adminSwitch";
import EventFormsManager from "./eventFormsManager";
import QuestionComposer, {
  draftToPayload,
  FORM_KIND_LABEL,
  type DraftQuestions,
} from "./questionComposer";

type Props = {
  /** When present, the form edits this event; otherwise it creates a new one. */
  event?: EventItem;
};

// Starting "What to Expect" points for a NEW event. They are pre-filled into
// the editor so the admin can tweak or delete them instead of starting blank.
const DEFAULT_EXPECTATIONS = [
  "An engaging, professionally organised Koje Group experience",
  "Networking with creatives, entrepreneurs, and industry guests",
  "Live moments, highlights, and memorable interactions",
  "Hosted at a carefully selected venue",
  "A warm confirmation email once you register",
];

// Convert a stored datetime to the value a datetime-local input expects.
// Uses the wall-clock parser so the time shown is exactly the time saved —
// no timezone shifting on the way in or out of the form.
function toLocalInput(iso: string | null | undefined): string {
  const d = parseEventDate(iso);
  if (!d) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

/**
 * The five sections, named once. Steps in create mode, anchors in edit mode.
 */
const STEPS = [
  { title: "Basics", icon: "bi-card-text", short: "Basics" },
  { title: "Schedule & Venue", icon: "bi-geo-alt", short: "When & where" },
  { title: "Media", icon: "bi-image", short: "Media" },
  { title: "Supporters", icon: "bi-heart", short: "Options" },
  { title: "Registration Questions", icon: "bi-ui-checks", short: "Questions" },
  { title: "Publishing", icon: "bi-broadcast", short: "Publish" },
] as const;

export default function EventForm({ event }: Props) {
  const router = useRouter();
  const editing = Boolean(event);

  /* A wizard when creating, one long page when editing.
     Creating is a guided task nobody has done before for this event; editing
     is "change the one thing I came here for", and making someone walk five
     steps to fix a typo would be worse, not better. */
  const [step, setStep] = useState(0);
  const wizard = !editing;

  /* Creating starts with one question — normal event or pop-up market — since
     a pop-up changes what the rest of the setup asks for. Editing skips it;
     the type can still be changed under Basics. */
  const [typeChosen, setTypeChosen] = useState(editing);

  /* Creating only: which forms get this event's own questions. Each starts
     as a copy of the default and is edited in the builder right after saving. */
  const [customForms, setCustomForms] = useState<Record<PerEventFormKind, boolean>>({
    event_registration: false,
    popup_vendor: false,
  });
  /* The questions composed for each, before the event exists. */
  const [drafts, setDrafts] = useState<Record<PerEventFormKind, DraftQuestions | null>>({
    event_registration: null,
    popup_vendor: null,
  });
  const [composing, setComposing] = useState<PerEventFormKind | null>(null);

  const [form, setForm] = useState({
    event_type: (event?.event_type ?? "normal") as EventType,
    vendor_registrations_closed: event?.vendor_registrations_closed ?? false,
    vendor_fee: event?.vendor_fee != null ? String(event.vendor_fee) : "",
    vendor_registration_closes_at: toLocalInput(event?.vendor_registration_closes_at),
    vendor_success_title: event?.vendor_success_title ?? "",
    vendor_success_body: event?.vendor_success_body ?? "",
    registration_success_title: event?.registration_success_title ?? "",
    registration_success_body: event?.registration_success_body ?? "",
    title: event?.title ?? "",
    slug: event?.slug ?? "",
    summary: event?.summary ?? "",
    description: event?.description ?? "",
    // Editing keeps the event's own saved points; creating starts from the
    // defaults above, which the admin can edit or remove.
    expectations:
      event?.expectations && event.expectations.length > 0
        ? event.expectations
        : [...DEFAULT_EXPECTATIONS],
    starts_at: toLocalInput(event?.starts_at),
    ends_at: toLocalInput(event?.ends_at),
    venue: event?.venue ?? "",
    address: event?.address ?? "",
    banner_image: event?.banner_image ?? "",
    capacity: event?.capacity != null ? String(event.capacity) : "",
    is_published: event?.is_published ?? false,
    // Matches the database defaults: donations on, volunteering off.
    donations_enabled: event?.donations_enabled ?? true,
    volunteers_enabled: event?.volunteers_enabled ?? false,
    registrations_closed: event?.registrations_closed ?? false,
    registration_closes_at: toLocalInput(event?.registration_closes_at),
    feedback_enabled: event?.feedback_enabled ?? false,
  });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  /** The saved banner whose file could not be loaded (e.g. missing on the server). */
  const [brokenBanner, setBrokenBanner] = useState<string | null>(null);

  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  // --- "What to Expect" bullet editor -------------------------------------
  const setExpectation = (index: number, value: string) =>
    setForm((prev) => ({
      ...prev,
      expectations: prev.expectations.map((v, i) => (i === index ? value : v)),
    }));

  const addExpectation = () =>
    setForm((prev) => ({ ...prev, expectations: [...prev.expectations, ""] }));

  const removeExpectation = (index: number) =>
    setForm((prev) => {
      const next = prev.expectations.filter((_, i) => i !== index);
      // Never leave the editor with zero rows.
      return { ...prev, expectations: next.length > 0 ? next : [""] };
    });

  const handleImageUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    // Clear the picker so choosing the same file again still uploads.
    e.target.value = "";
    if (!file) return;
    setUploading(true);
    setUploadError(null);
    try {
      const res = await admin.uploadImage(file);
      set("banner_image", res.url);
    } catch (err) {
      setUploadError(
        err instanceof ApiError
          ? err.firstError() ?? err.message
          : "Image upload failed."
      );
    } finally {
      setUploading(false);
    }
  };

  /**
   * The browser cannot report a validation error on a field it cannot show:
   * submitting with an empty title from step 4 fails silently in the console.
   * So jump to the step that owns the problem before letting the browser
   * validate.
   */
  const jumpToInvalid = (formEl: HTMLFormElement) => {
    const invalid = formEl.querySelector(":invalid") as HTMLElement | null;
    if (!invalid) return false;

    const owner = invalid.closest("fieldset");
    if (!owner) return false;

    const index = Array.from(formEl.querySelectorAll("fieldset")).indexOf(owner);
    if (index >= 0 && index !== step) {
      setStep(index);
      return true;
    }

    return false;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (wizard) {
      const formEl = e.currentTarget as HTMLFormElement;

      if (jumpToInvalid(formEl)) {
        // Let the step render before asking the browser to report on it.
        setTimeout(() => formEl.reportValidity(), 0);
        return;
      }

      if (!formEl.checkValidity()) {
        formEl.reportValidity();
        return;
      }
    }
    setError(null);

    // Drop blank rows; at least one real bullet is required.
    const expectations = form.expectations
      .map((v) => v.trim())
      .filter(Boolean);

    if (expectations.length === 0) {
      setError("Add at least one “What to Expect” point.");
      return;
    }

    setSaving(true);

    const payload = {
      title: form.title,
      slug: form.slug || undefined,
      summary: form.summary || null,
      description: form.description || null,
      expectations,
      starts_at: form.starts_at.replace("T", " "),
      ends_at: form.ends_at ? form.ends_at.replace("T", " ") : null,
      venue: form.venue || null,
      address: form.address || null,
      banner_image: form.banner_image || null,
      capacity: form.capacity ? Number(form.capacity) : null,
      is_published: form.is_published,
      donations_enabled: form.donations_enabled,
      volunteers_enabled: form.volunteers_enabled,
      registrations_closed: form.registrations_closed,
      registration_closes_at: form.registration_closes_at
        ? form.registration_closes_at.replace("T", " ")
        : null,
      feedback_enabled: form.feedback_enabled,
      event_type: form.event_type,
      vendor_registrations_closed: form.vendor_registrations_closed,
      vendor_fee: form.vendor_fee.trim() === "" ? null : Number(form.vendor_fee),
      vendor_registration_closes_at: form.vendor_registration_closes_at
        ? form.vendor_registration_closes_at.replace("T", " ")
        : null,
      vendor_success_title: form.vendor_success_title.trim() || null,
      vendor_success_body: form.vendor_success_body.trim() || null,
      registration_success_title: form.registration_success_title.trim() || null,
      registration_success_body: form.registration_success_body.trim() || null,
    } as Partial<EventItem>;

    try {
      if (editing && event) {
        await admin.events.update(event.slug, payload);
        successToast("Event updated");
      } else {
        const created = await admin.events.create(payload);
        const kinds = (Object.keys(customForms) as PerEventFormKind[]).filter(
          (k) =>
            customForms[k] &&
            (k === "event_registration" || form.event_type === "popup")
        );
        // The event's own forms, built from the questions composed above.
        // The event already exists at this point, so a failure here must not
        // leave the admin on the create screen — pressing Create again would
        // make a second event. Say what happened and open the event instead.
        try {
          for (const k of kinds) {
            const draft = drafts[k];
            await admin.forms.customiseForEvent(
              created.data.slug,
              k,
              draft ? draftToPayload(draft) : undefined
            );
          }
        } catch (formErr) {
          await errorAlert(
            "Event created, but its questions were not saved",
            formErr instanceof ApiError
              ? formErr.firstError() ?? formErr.message
              : "Open the event's Registration Questions section to set them up."
          );
          router.push(`/admin/events/${created.data.slug}/edit`);
          return;
        }
        successToast(
          kinds.length > 0 ? "Event and its registration questions saved" : "Event created"
        );
      }
      router.push("/admin/events");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.firstError() ?? err.message
          : "Could not save the event."
      );
      setSaving(false);
    }
  };

  if (!typeChosen) {
    const choose = (type: EventType) => {
      set("event_type", type);
      setTypeChosen(true);
    };

    return (
      <div className="koje-type-choice">
        <p className="koje-type-choice-lead">What kind of event is this?</p>
        <div className="row g-3">
          <div className="col-md-6">
            <button
              type="button"
              className="koje-type-card"
              onClick={() => choose("normal")}
            >
              <i className="bi bi-calendar-event" aria-hidden="true" />
              <span className="koje-type-card-title">Normal event</span>
              <span className="koje-type-card-note">
                Guests register through the registration form. Nothing else to
                set up.
              </span>
            </button>
          </div>
          <div className="col-md-6">
            <button
              type="button"
              className="koje-type-card"
              onClick={() => choose("popup")}
            >
              <i className="bi bi-shop" aria-hidden="true" />
              <span className="koje-type-card-title">Pop-up market</span>
              <span className="koje-type-card-note">
                Guests register as normal. Vendors register separately; you
                select the ones you want, set each one&rsquo;s fee, and they
                pay on the event&rsquo;s own payment page.
              </span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="ul-admin-form ul-sform"
      // The browser will not report an error on a field hidden by the wizard —
      // it refuses to submit and logs "not focusable" instead. We validate in
      // handleSubmit, where we can step to the field first.
      noValidate={wizard}
    >
      {wizard && (
        <>
          {/* Every step is reachable at any time. Blocking step 3 until 1 and 2
              are perfect is how you trap someone who wants to fill in what they
              know and come back — and the only two required fields live in the
              first two steps anyway, so the server still cannot be given
              nonsense. */}
          <div className="koje-wiz-head">
            <div className="koje-stepper" role="tablist" aria-label="Event setup">
              {STEPS.map((s2, i) => (
                <button
                  key={s2.title}
                  type="button"
                  role="tab"
                  aria-selected={step === i}
                  className={`koje-step${step === i ? " is-current" : ""}${
                    i < step ? " is-done" : ""
                  }`}
                  onClick={() => setStep(i)}
                  title={s2.title}
                >
                  <span className="koje-step-num">
                    {i < step ? (
                      <i className="bi bi-check-lg" aria-hidden="true" />
                    ) : (
                      <i className={`bi ${s2.icon}`} aria-hidden="true" />
                    )}
                  </span>
                  <span className="koje-step-label">{s2.short}</span>
                </button>
              ))}
            </div>

            {/* A bar rather than "Step 2 of 5": the same information, read
                without counting, and it moves as you go. */}
            <div className="koje-wiz-progress" aria-hidden="true">
              <span style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} />
            </div>
            <p className="koje-step-count">
              Step {step + 1} of {STEPS.length} — {STEPS[step].title}
            </p>
          </div>
        </>
      )}

      {/* ---- 1. Basics ---- */}
      <fieldset
        className="ul-fset"
        hidden={wizard && step !== 0}
      >
        <div className="ul-fset-head">
          <span className="ul-fset-num">1</span>
          <div>
            <h3>Basics</h3>
            <p>The name, the web address, and what the event is about.</p>
          </div>
        </div>

        <div className="form-group">
          <label htmlFor="ev-type">Event type</label>
          <select
            id="ev-type"
            value={form.event_type}
            onChange={(e) => set("event_type", e.target.value as EventType)}
          >
            <option value="normal">Normal event</option>
            <option value="popup">Pop-up market (guests and vendors)</option>
          </select>
          <small>
            A pop-up market shows &ldquo;Register as Guest&rdquo; and
            &ldquo;Register as Vendor&rdquo; on its page and card.
          </small>
        </div>

        {/* The title carries the page, so it is typed at a size that reflects
            that rather than at the same 14px as a capacity number. */}
        <div className="form-group koje-field-lead">
          <label htmlFor="ev-title">
            Title <span className="req" aria-hidden="true">*</span>
          </label>
          <input
            id="ev-title"
            type="text"
            required
            value={form.title}
            onChange={(e) => set("title", e.target.value)}
            placeholder="e.g. Koje Originals Fashion Show"
          />
        </div>

        <div className="form-group">
          <label htmlFor="ev-slug">Page URL (slug)</label>
          <div className="ul-slug-input">
            <span className="prefix">/events/</span>
            <input
              id="ev-slug"
              type="text"
              value={form.slug}
              onChange={(e) =>
                set(
                  "slug",
                  e.target.value
                    .toLowerCase()
                    .replace(/[^a-z0-9\s-]/g, "")
                    .replace(/\s+/g, "-")
                )
              }
              placeholder={editing ? "" : "auto-generated from the title"}
            />
          </div>
          <small>
            Leave blank to auto-generate from the title. Edit to set a custom
            URL.
          </small>
        </div>

        <div className="form-group">
          <label htmlFor="ev-summary">Short summary</label>
          <input
            id="ev-summary"
            type="text"
            maxLength={500}
            value={form.summary}
            onChange={(e) => set("summary", e.target.value)}
            placeholder="One line, shown on cards and under the event title"
          />
        </div>

        <div className="form-group">
          <label htmlFor="ev-description">Full description</label>
          <textarea
            id="ev-description"
            rows={6}
            value={form.description}
            onChange={(e) => set("description", e.target.value)}
            placeholder="Leave a blank line between paragraphs."
          />
          <small>
            Blank lines become separate paragraphs on the event page.
          </small>
        </div>

        <div className="form-group">
          <label>What to Expect *</label>
          <small>
            Shown as a grid of cards on the event page. Add as many as you need.
          </small>

          {/* Each point is its own row rather than a bare input in a stack:
              five plain fields in a column read as one long field, and it was
              never obvious that the number on the left was its position. */}
          {form.expectations.map((value, i) => (
            <div className="koje-repeat-row" key={i}>
              <span className="koje-repeat-handle" aria-hidden="true">
                {i + 1}
              </span>
              <input
                type="text"
                value={value}
                maxLength={255}
                onChange={(e) => setExpectation(i, e.target.value)}
                placeholder={`Point ${i + 1}`}
                aria-label={`What to expect point ${i + 1}`}
              />
              <button
                type="button"
                className="koje-repeat-remove"
                onClick={() => removeExpectation(i)}
                disabled={form.expectations.length === 1 && !value}
                aria-label={`Remove point ${i + 1}`}
                title="Remove this point"
              >
                <i className="bi bi-x-lg" />
              </button>
            </div>
          ))}

          <button
            type="button"
            className="ul-btn ul-btn--sm ul-btn--outline"
            onClick={addExpectation}
          >
            <i className="bi bi-plus-lg" /> Add point
          </button>
        </div>
      </fieldset>

      {/* ---- 2. Schedule & venue ---- */}
      <fieldset
        className="ul-fset"
        hidden={wizard && step !== 1}
      >
        <div className="ul-fset-head">
          <span className="ul-fset-num">2</span>
          <div>
            <h3>Schedule &amp; Venue</h3>
            <p>
              Times are saved and shown exactly as typed — no timezone
              conversion.
            </p>
          </div>
        </div>

        <div className="row ul-bs-row">
          <div className="col-md-6 form-group">
            <label htmlFor="ev-starts">Starts at *</label>
            <input
              id="ev-starts"
              type="datetime-local"
              required
              value={form.starts_at}
              onChange={(e) => set("starts_at", e.target.value)}
            />
          </div>
          <div className="col-md-6 form-group">
            <label htmlFor="ev-ends">Ends at</label>
            <input
              id="ev-ends"
              type="datetime-local"
              value={form.ends_at}
              onChange={(e) => set("ends_at", e.target.value)}
            />
          </div>
        </div>

        <div className="row ul-bs-row">
          <div className="col-md-6 form-group">
            <label htmlFor="ev-venue">Venue</label>
            <input
              id="ev-venue"
              type="text"
              value={form.venue}
              onChange={(e) => set("venue", e.target.value)}
              placeholder="e.g. Landmark Centre, or Zoom"
            />
          </div>
          <div className="col-md-6 form-group">
            <label htmlFor="ev-capacity">Capacity</label>
            <input
              id="ev-capacity"
              type="number"
              min={1}
              value={form.capacity}
              onChange={(e) => set("capacity", e.target.value)}
              placeholder="Leave blank for unlimited"
            />
            <small>
              Once reached, registration closes automatically. Not shown on the
              public page.
            </small>
          </div>
        </div>

        <div className="form-group">
          <label htmlFor="ev-address">Address</label>
          <input
            id="ev-address"
            type="text"
            value={form.address}
            onChange={(e) => set("address", e.target.value)}
          />
        </div>
      </fieldset>

      {/* ---- 3. Media ---- */}
      <fieldset
        className="ul-fset"
        hidden={wizard && step !== 2}
      >
        <div className="ul-fset-head">
          <span className="ul-fset-num">3</span>
          <div>
            <h3>Media</h3>
            <p>
              The banner fills the page hero and a 16:9 frame further down. Any
              size works — it is cropped to fit, so keep the subject centred.
            </p>
          </div>
        </div>

        <div className="form-group">
          <label htmlFor="ev-banner">Banner image</label>

          {form.banner_image && (
            <div className="ul-banner-preview">
              {brokenBanner === form.banner_image ? (
                <div className="ul-banner-missing">
                  <i className="bi bi-image" aria-hidden="true" />
                  <span>
                    This image can&rsquo;t be found on the server. Upload a new
                    one below.
                  </span>
                </div>
              ) : (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={imageUrl(form.banner_image)}
                  alt="Banner preview"
                  onError={() => setBrokenBanner(form.banner_image)}
                />
              )}
              <button
                type="button"
                className="ul-banner-preview-remove"
                onClick={() => set("banner_image", "")}
                aria-label="Remove image"
              >
                <i className="bi bi-x-lg" />
              </button>
            </div>
          )}

          <label className="ul-upload-btn">
            <i className="bi bi-cloud-arrow-up" />
            {uploading
              ? "Uploading…"
              : form.banner_image
              ? "Replace image"
              : "Upload image"}
            <input
              id="ev-banner"
              type="file"
              accept="image/*"
              onChange={handleImageUpload}
              disabled={uploading}
              hidden
            />
          </label>
          {uploadError && (
            <p className="ul-admin-error" role="alert">
              {uploadError}
            </p>
          )}
          <small>
            JPG, PNG, WEBP or GIF up to 5&nbsp;MB. Landscape works best.
          </small>
        </div>
      </fieldset>

      {/* ---- 4. Supporters ---- */}
      <fieldset
        className="ul-fset"
        hidden={wizard && step !== 3}
      >
        <div className="ul-fset-head">
          <span className="ul-fset-num">4</span>
          <div>
            <h3>Supporters</h3>
            <p>
              Which extra buttons appear beside &ldquo;Register&rdquo; on the
              event page.
            </p>
          </div>
        </div>

        {form.event_type === "popup" && (
          <div className="koje-popup-settings">
            <h4>
              <i className="bi bi-shop" aria-hidden="true" /> Pop-up vendors
            </h4>

            <div className="form-group">
              <label htmlFor="ev-vendor-fee">Vendor fee (₦)</label>
              <input
                id="ev-vendor-fee"
                type="number"
                min={0}
                step="0.01"
                placeholder="Leave blank if free"
                value={form.vendor_fee}
                onChange={(e) => set("vendor_fee", e.target.value)}
              />
              <small>
                Every selected vendor pays this. You can change it any time on
                the event&rsquo;s Vendors tab — it applies to everyone who
                hasn&rsquo;t paid yet.
              </small>
            </div>

            {/* Worded positively and on by default. It used to read "Close
                vendor registration", which was easily switched on by mistake —
                hiding the Register as Vendor button on new pop-ups. */}
            <AdminSwitch
              id="ev-vendor-open"
              label="Accept vendor registrations"
              hint="Shows “Register as Vendor” on the event. Turn off to stop new vendor sign-ups — guest registration is not affected, and selected vendors can still pay."
              checked={!form.vendor_registrations_closed}
              onChange={(v) => set("vendor_registrations_closed", !v)}
            />

            {/* Same idea as the guest auto-close below: vendors usually need
                to stop days before the market so stalls can be planned. */}
            {!form.vendor_registrations_closed && (
              <div className="form-group">
                <label htmlFor="ev-vendor-closes">
                  Close vendor registration automatically at
                </label>
                <input
                  id="ev-vendor-closes"
                  type="datetime-local"
                  value={form.vendor_registration_closes_at}
                  onChange={(e) =>
                    set("vendor_registration_closes_at", e.target.value)
                  }
                />
                <p className="ul-fset-note">
                  <i className="bi bi-info-circle" /> Optional. Leave blank to
                  keep vendor sign-ups open until the event is over. Guest
                  registration has its own closing time below.
                </p>
              </div>
            )}

            <div className="form-group">
              <label htmlFor="ev-vendor-success-title">
                Message after a vendor registers — heading
              </label>
              <input
                id="ev-vendor-success-title"
                type="text"
                maxLength={255}
                placeholder="e.g. Application received! 🎉"
                value={form.vendor_success_title}
                onChange={(e) => set("vendor_success_title", e.target.value)}
              />
            </div>
            <div className="form-group">
              <label htmlFor="ev-vendor-success-body">
                Message after a vendor registers — text
              </label>
              <textarea
                id="ev-vendor-success-body"
                rows={3}
                maxLength={2000}
                placeholder="e.g. Thanks for applying. We review every brand and email you if you're selected, with a link to pay your vendor fee."
                value={form.vendor_success_body}
                onChange={(e) => set("vendor_success_body", e.target.value)}
              />
              <small>
                Shown in the pop-up right after a vendor signs up. Leave blank
                to use the wording from Admin → Forms → Pop-up Vendor
                Registration.
              </small>
            </div>

            {event?.slug && (
              <p className="ul-fset-note">
                <i className="bi bi-link-45deg" /> Payment page for selected
                vendors: <code>/events/{event.slug}/vendor-payment</code> ·{" "}
                <Link href={`/admin/events/${event.slug}/popup-vendors`}>
                  Select vendors and set fees
                </Link>{" "}
                · Build this event&rsquo;s vendor questions under{" "}
                <Link href={`/admin/events/${event.slug}/forms`}>
                  Registration forms
                </Link>
                .
              </p>
            )}
          </div>
        )}

        <AdminSwitch
          id="ev-donations"
          label="Accept donations for this event"
          hint="Shows the “Support this Event” button. Donors see your bank details and tell you what they sent — there is no payment gateway."
          checked={form.donations_enabled}
          onChange={(v) => set("donations_enabled", v)}
        />

        <AdminSwitch
          id="ev-volunteers"
          label="Accept volunteer applications"
          hint="Shows the “Volunteer” button. Applications appear under Volunteers for you to accept or decline."
          checked={form.volunteers_enabled}
          onChange={(v) => set("volunteers_enabled", v)}
        />

        <AdminSwitch
          id="ev-feedback"
          label="Collect feedback for this event"
          hint="Opens a feedback form at this event's own address. Responses appear under Event Feedback."
          checked={form.feedback_enabled}
          onChange={(v) => set("feedback_enabled", v)}
        />

        {form.feedback_enabled && event?.slug && (
          <p className="ul-fset-note">
            <i className="bi bi-link-45deg" /> Share this link after the event:{" "}
            <code>/events/{event.slug}/feedback</code>
          </p>
        )}

        <AdminSwitch
          id="ev-reg-closed"
          label="Close registration now"
          hint="Stops sign-ups straight away and shows “Registration closed” on the event page. Turn it back off to reopen."
          checked={form.registrations_closed}
          onChange={(v) => set("registrations_closed", v)}
        />

        {/* Only worth showing when sign-ups are still open — an auto-close time
            is meaningless once the switch above has already closed them. */}
        {!form.registrations_closed && (
          <div className="form-group">
            <label htmlFor="ev-reg-closes">
              Close registration automatically at
            </label>
            <input
              id="ev-reg-closes"
              type="datetime-local"
              value={form.registration_closes_at}
              onChange={(e) => set("registration_closes_at", e.target.value)}
            />
            <p className="ul-fset-note">
              <i className="bi bi-info-circle" /> Optional. Leave blank to keep
              sign-ups open until the event itself is over — an event stops
              taking registrations on its own once it has ended.
            </p>
          </div>
        )}

        <div className="form-group">
          <label htmlFor="ev-reg-success-title">
            Message after a guest registers — heading
          </label>
          <input
            id="ev-reg-success-title"
            type="text"
            maxLength={255}
            placeholder="e.g. You're registered! 🎉"
            value={form.registration_success_title}
            onChange={(e) => set("registration_success_title", e.target.value)}
          />
        </div>
        <div className="form-group">
          <label htmlFor="ev-reg-success-body">
            Message after a guest registers — text
          </label>
          <textarea
            id="ev-reg-success-body"
            rows={3}
            maxLength={2000}
            placeholder="e.g. Thanks for registering. A confirmation email is on its way, and we'll remind you before the event."
            value={form.registration_success_body}
            onChange={(e) => set("registration_success_body", e.target.value)}
          />
          <small>
            Shown in the pop-up right after someone registers. Leave blank to
            use the wording from Admin → Forms → Event Registration.
          </small>
        </div>

        {form.donations_enabled && (
          <p className="ul-fset-note">
            <i className="bi bi-info-circle" /> Donations use your{" "}
            <Link href="/admin/donation-accounts">receiving accounts</Link>. If
            none are set up, the button still shows but tells donors to get in
            touch instead.
          </p>
        )}
      </fieldset>

      {/* ---- 5. Registration questions ---- */}
      <fieldset
        className="ul-fset"
        hidden={wizard && step !== 4}
      >
        <div className="ul-fset-head">
          <span className="ul-fset-num">5</span>
          <div>
            <h3>Registration Questions</h3>
            <p>
              {form.event_type === "popup"
                ? "What guests and vendors are asked when they register. Each has its own form."
                : "What guests are asked when they register for this event."}
            </p>
          </div>
        </div>

        {editing && event ? (
          <EventFormsManager slug={event.slug} embedded />
        ) : (
          <div className="koje-qforms">
            {(form.event_type === "popup"
              ? (["event_registration", "popup_vendor"] as const)
              : (["event_registration"] as const)
            ).map((kind) => {
              const custom = customForms[kind];
              const draft = drafts[kind];
              return (
                <section className="koje-qform" key={kind}>
                  <header className="koje-qform-head">
                    <span className="koje-qform-icon">
                      <i
                        className={`bi ${kind === "popup_vendor" ? "bi-shop" : "bi-person-check"}`}
                        aria-hidden="true"
                      />
                    </span>
                    <div>
                      <h4>{FORM_KIND_LABEL[kind]}</h4>
                      <p>
                        {kind === "popup_vendor"
                          ? "What vendors are asked when they apply for a stall."
                          : "What guests are asked when they register."}
                      </p>
                    </div>
                  </header>

                  <div className="koje-qform-toggle" role="radiogroup" aria-label={FORM_KIND_LABEL[kind]}>
                    <button
                      type="button"
                      role="radio"
                      aria-checked={!custom}
                      className={!custom ? "is-on" : ""}
                      onClick={() => setCustomForms((c) => ({ ...c, [kind]: false }))}
                    >
                      <i className="bi bi-files" aria-hidden="true" />
                      <span>
                        <strong>Default questions</strong>
                        <small>Same as every other event</small>
                      </span>
                    </button>
                    <button
                      type="button"
                      role="radio"
                      aria-checked={custom}
                      className={custom ? "is-on" : ""}
                      onClick={() => setCustomForms((c) => ({ ...c, [kind]: true }))}
                    >
                      <i className="bi bi-ui-checks" aria-hidden="true" />
                      <span>
                        <strong>Custom questions</strong>
                        <small>Written for this event only</small>
                      </span>
                    </button>
                  </div>

                  {custom && (
                    <div className="koje-qform-compose">
                      <span>
                        {draft
                          ? `${draft.length} question${draft.length === 1 ? "" : "s"} ready`
                          : "Starts from the default questions"}
                      </span>
                      <button type="button" className="ul-btn ul-btn--sm" onClick={() => setComposing(kind)}>
                        <i className="bi bi-pencil-square" aria-hidden="true" />
                        {draft ? "Edit questions" : "Compose questions"}
                      </button>
                    </div>
                  )}
                </section>
              );
            })}

            {composing && (
              <QuestionComposer
                kind={composing}
                draft={drafts[composing]}
                onChange={(d) => setDrafts((prev) => ({ ...prev, [composing]: d }))}
                onClose={() => setComposing(null)}
              />
            )}
          </div>
        )}
      </fieldset>

      {/* ---- 6. Publishing ---- */}
      <fieldset
        className="ul-fset"
        hidden={wizard && step !== 5}
      >
        <div className="ul-fset-head">
          <span className="ul-fset-num">6</span>
          <div>
            <h3>Publishing</h3>
            <p>An unpublished event has no public page at all.</p>
          </div>
        </div>

        <AdminSwitch
          id="ev-published"
          label="Published"
          hint={
            form.slug
              ? `Live at /events/${form.slug}`
              : "Live on the public site once saved."
          }
          checked={form.is_published}
          onChange={(v) => set("is_published", v)}
        />
      </fieldset>

      {error && <div className="ul-admin-error">{error}</div>}

      <div className="koje-wiz-foot">
        <div className="koje-wiz-foot-left">
          {wizard && step > 0 ? (
            <button
              type="button"
              className="koje-wiz-back"
              onClick={() => setStep((n) => n - 1)}
            >
              <i className="bi bi-arrow-left" aria-hidden="true" /> Back
            </button>
          ) : (
            <button
              type="button"
              className="koje-wiz-back"
              onClick={() => router.push("/admin/events")}
            >
              Cancel
            </button>
          )}
        </div>

        <div className="koje-wiz-foot-right">
          {wizard && step < STEPS.length - 1 ? (
            <>
              {/* Publishing is the last step and defaults to off, so saving early
                  stores a draft. Someone who has the title and date but not the
                  photos should not have to click through three empty steps. */}
              <button type="submit" className="koje-wiz-draft" disabled={saving}>
                {saving ? "Saving…" : "Save as draft"}
              </button>
              <button
                type="button"
                className="ul-btn koje-wiz-next"
                onClick={() => setStep((n) => n + 1)}
              >
                Next: {STEPS[step + 1].short}{" "}
                <i className="bi bi-arrow-right" aria-hidden="true" />
              </button>
            </>
          ) : (
            <button type="submit" className="ul-btn koje-wiz-next" disabled={saving}>
              <i className="bi bi-check-lg" aria-hidden="true" />
              {saving ? "Saving…" : editing ? "Update Event" : "Create Event"}
            </button>
          )}
        </div>
      </div>
    </form>
  );
}
