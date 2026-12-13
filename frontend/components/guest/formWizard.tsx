"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ApiError,
  events as eventsApi,
  forms,
  type PerEventFormKind,
  type EventItem,
  type FormAnswerPayload,
  type FormDefinition,
  type FormFieldDef,
} from "@/utils/api";

/** Forms an event can have its own copy of (see Admin → event → Registration forms). */
const PER_EVENT_KINDS: string[] = ["event_registration", "popup_vendor"];
import FormFieldControl, { type FieldValue } from "./formField";

type Values = Record<string, FieldValue>;

/**
 * Narrative copy for the left panel, keyed by step index.
 *
 * The reference onboarding page pairs every step with a line of reassurance
 * rather than repeating the question. There are more steps than entries only if
 * an admin adds one, so the last entry is reused as a fallback.
 */
/**
 * Backdrop for each form's narrative panel.
 *
 * Drop the two photos in as public/images/questionnaire.jpg and
 * public/images/volunteer.jpg. Until then the panel falls back to the theme
 * image, so a missing file leaves a plain purple panel rather than a broken one.
 */
const BACKDROP: Record<string, string> = {
  questionnaire: "/images/questionnaire.jpg",
  volunteer: "/images/volunteer.jpg",
};

const NARRATIVE: Record<string, { icon: string; heading: string; body: string }[]> = {
  questionnaire: [
    {
      icon: "bi-person-heart",
      heading: "Thank you for standing with us.",
      body: "Your gift goes further when we know who you are. A few details help us keep you close to the work you have made possible.",
    },
    {
      icon: "bi-gift",
      heading: "Every gift has a story behind it.",
      body: "Knowing what moved you to give helps us tell that story well, and put your support where it means the most.",
    },
    {
      icon: "bi-compass",
      heading: "Let's keep this going.",
      body: "Tell us which parts of our work speak to you, and how involved you would like to be from here.",
    },
  ],
  popup_vendor: [
    {
      icon: "bi-shop",
      heading: "Bring your brand to the market.",
      body: "Every pop-up is built around the vendors in the room. Start with who you are and how we can reach you.",
    },
    {
      icon: "bi-bag-heart",
      heading: "Show us what you'll be selling.",
      body: "We pick a balanced mix of brands for every market. If you are selected, we'll send you a link to pay your vendor fee.",
    },
  ],
  volunteer: [
    {
      icon: "bi-people",
      heading: "Our events run on people like you.",
      body: "Every showcase, workshop and market day is carried by volunteers who give their time. Let's start with who you are.",
    },
    {
      icon: "bi-calendar-heart",
      heading: "Tell us how you can help.",
      body: "There is no small contribution. Knowing when you are free and what you enjoy lets us match you to the right role.",
    },
    {
      icon: "bi-chat-heart",
      heading: "Almost done.",
      body: "A sentence about why you want to join tells us more than a form ever could. We read every one.",
    },
  ],
};

/**
 * Multi-step renderer for an admin-defined form.
 *
 * Steps come from the distinct `step` values on the fields, so the admin
 * controls the pagination by assigning questions to steps — there is no
 * separate structure to keep in sync.
 */
export default function FormWizard({
  formKey,
  donationId,
  eventSlug,
  eventTitle,
  pinnedToEvent = false,
  onSubmit,
  submitLabel,
}: {
  formKey: string;
  /** Set when arriving from a donation invite; pins the response to that event. */
  donationId?: number;
  /** Set when arriving from an event page; preselects that event. */
  eventSlug?: string;
  /** Shown in the heading when the form belongs to one event. */
  eventTitle?: string;
  /**
   * The event comes from the URL and is not the visitor's to change — submits
   * go to the event-scoped endpoint, which ignores any event answer. Used by
   * the per-event feedback page.
   */
  pinnedToEvent?: boolean;
  /**
   * Send the answers somewhere other than the generic form endpoints.
   *
   * The vendor application needs this: its answers belong to a
   * vendor_application row, not to a standalone submission, so it posts to
   * /vendor/applications instead. Everything else the wizard does — steps,
   * validation, "Other" handling, error mapping — is identical, and writing a
   * second wizard to change one line would be the wrong trade.
   *
   * Throw an ApiError from here and the field-level error handling below still
   * applies.
   */
  onSubmit?: (answers: FormAnswerPayload) => Promise<void>;
  /** Replaces the built-in success screen when the caller navigates away. */
  submitLabel?: string;
}) {
  const [form, setForm] = useState<FormDefinition | null>(null);
  const [events, setEvents] = useState<{ id: number; title: string; slug: string }[]>(
    []
  );
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [values, setValues] = useState<Values>({});
  const [others, setOthers] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [stepIndex, setStepIndex] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    let active = true;

    // The event list is only needed if the form asks for one, but it is cheap
    // and fetching it alongside avoids a second spinner mid-wizard.
    Promise.all([
      // Guest/vendor registration on an event page: that event's own form.
      pinnedToEvent && eventSlug && PER_EVENT_KINDS.includes(formKey)
        ? forms.showForEvent(eventSlug, formKey as PerEventFormKind)
        : forms.show(formKey),
      eventsApi.list({ upcoming: true }).catch(() => null),
    ])
      .then(([def, list]) => {
        if (!active) return;

        const options = (list?.data ?? []).map((e: EventItem) => ({
          id: e.id,
          title: e.title,
          slug: e.slug,
        }));

        setForm(def.data);
        setEvents(options);
        setLoadError(null);

        // Preselect the event they came from, so nobody hunts for it again in
        // a dropdown they just navigated away from.
        if (eventSlug) {
          const match = options.find((e) => e.slug === eventSlug);
          const field = def.data.fields.find((f) => f.type === "event");
          if (match && field) {
            setValues((prev) => ({ ...prev, [field.slug]: String(match.id) }));
          }
        }
      })
      .catch((err) => {
        if (!active) return;
        // A 404 means the form row is missing rather than the request failing,
        // which is a very different thing to chase. Say which it was.
        setLoadError(
          err instanceof ApiError && err.status === 404
            ? "This form is not set up yet. Please contact us so we can help."
            : "This form could not be loaded. Please refresh to try again."
        );
      })
      .finally(() => active && setLoading(false));

    return () => {
      active = false;
    };
  }, [formKey, eventSlug]);

  // One question per screen, exactly as the onboarding reference does it. The
  // field's `step` still groups questions into named sections for the left
  // panel and the admin builder, but it no longer controls pagination — asking
  // six things at once was what made this read like a form rather than a
  // conversation.
  const steps = useMemo(() => {
    if (!form) return [] as FormFieldDef[][];
    return form.fields.map((field) => [field]);
  }, [form]);

  const current = steps[stepIndex] ?? [];
  const isLast = stepIndex === steps.length - 1;
  /** The one question on this screen. */
  const field = current[0];

  // The narrative follows the current question's section, so the left panel
  // changes when the subject changes rather than on every single screen.
  const narrative = useMemo(() => {
    const list = NARRATIVE[formKey] ?? NARRATIVE.questionnaire;
    const section = (field?.step ?? 1) - 1;
    // An admin can add more sections than there is copy for; the last line
    // still reads as a closing note, so reuse it rather than showing blank.
    return list[Math.min(Math.max(section, 0), list.length - 1)];
  }, [formKey, field]);

  const setValue = (slug: string, next: FieldValue) => {
    setValues((prev) => ({ ...prev, [slug]: next }));
    // Clear the error as soon as the visitor acts on it, rather than leaving it
    // shouting until they try to advance again.
    setErrors((prev) => {
      if (!prev[slug]) return prev;
      const rest = { ...prev };
      delete rest[slug];
      return rest;
    });
  };

  /** Client-side required check. The server validates again regardless. */
  const validateStep = (): boolean => {
    const found: Record<string, string> = {};

    for (const field of current) {
      if (!field.is_required) continue;
      const value = values[field.slug];
      const empty =
        value === undefined ||
        value === "" ||
        (Array.isArray(value) && value.length === 0);
      if (empty) found[field.slug] = `${field.label} is required.`;
    }

    setErrors(found);
    return Object.keys(found).length === 0;
  };

  const next = () => {
    if (!validateStep()) return;
    setStepIndex((i) => Math.min(i + 1, steps.length - 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const back = () => {
    setStepIndex((i) => Math.max(i - 1, 0));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const submit = async () => {
    if (!form || !validateStep()) return;

    setSubmitting(true);
    setSubmitError(null);

    const payload: FormAnswerPayload = { ...values };

    // Free-text "Other" answers travel under their own key, and only for
    // fields that actually offer one.
    for (const field of form.fields) {
      if (field.allows_other && others[field.slug]) {
        payload[`${field.slug}_other`] = others[field.slug];
      }
    }
    if (donationId) payload.donation_id = donationId;

    try {
      // Pinned forms post to the event-scoped route, which takes the event from
      // the URL and drops any event answer — so feedback cannot be filed
      // against an event other than the one it was opened from.
      if (onSubmit) {
        // The caller owns the destination — and, when it navigates away, the
        // success screen too.
        await onSubmit(payload);
      } else if (pinnedToEvent && eventSlug) {
        await forms.submitForEvent(eventSlug, form.key, payload);
      } else {
        await forms.submit(form.key, payload);
      }
      setDone(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      if (err instanceof ApiError && err.errors) {
        // Server-side messages win: they cover rules the client does not know
        // about, like an option retired between load and submit.
        const mapped: Record<string, string> = {};
        for (const [key, messages] of Object.entries(err.errors)) {
          // "interests.0" reports against the field, not the element.
          mapped[key.split(".")[0]] = messages[0];
        }
        setErrors(mapped);

        // Jump back to the earliest step with an error, or the mistake is
        // invisible on whatever step they happen to be looking at.
        const bad = steps.findIndex((fields) =>
          fields.some((f) => mapped[f.slug])
        );
        if (bad >= 0) setStepIndex(bad);

        setSubmitError("Please check the highlighted answers.");
      } else {
        setSubmitError("Something went wrong. Please try again.");
      }
      window.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <div className="ul-wizard-state">Loading…</div>;
  }

  if (loadError || !form) {
    return (
      <div className="ul-wizard-state ul-wizard-state--error">
        {loadError ?? "This form is not available."}
      </div>
    );
  }

  if (done) {
    return (
      <div className="ul-wizard-done">
        <div className="icon">
          <i className="bi bi-check-lg" />
        </div>
        <h2>{form.success_title}</h2>
        {form.success_body && <p>{form.success_body}</p>}
        <Link href="/" className="ul-btn">
          <i className="flaticon-fast-forward-double-right-arrows-symbol" />
          Back to Home
        </Link>
      </div>
    );
  }

  return (
    <div className="ul-wz">
      {/* LEFT: the narrative panel. Hidden below lg, where the step copy alone
          carries the page and a second column would just push the form down. */}
      <aside
        className="ul-wz-aside"
        style={
          {
            "--wz-bg": `url(${BACKDROP[formKey] ?? "/images/uniform3.jpg"})`,
          } as React.CSSProperties
        }
      >
        <div>
          <div className="ul-wz-aside-icon">
            <i className={`bi ${narrative.icon}`} />
          </div>
          <h2 className="ul-wz-aside-title">{narrative.heading}</h2>
          <p className="ul-wz-aside-body">{narrative.body}</p>
        </div>

        <div className="ul-wz-aside-note">
          <i className="bi bi-quote" />
          <p>
            {formKey === "volunteer"
              ? "We read every application ourselves, and we reply to all of them."
              : "Everything you share stays with Koje Group. We never sell or pass on your details."}
          </p>
        </div>
      </aside>

      {/* RIGHT: the questions for this step. */}
      <section className="ul-wz-main">
        {/* The question is the heading. With one per screen, repeating it as a
            small label above a generic title would say the same thing twice. */}
        <div className="ul-wz-head">
          {/* Naming the event matters most on a per-event form, where the
              form title alone ("How did we do?") does not say which one. */}
          <p className="ul-wz-eyebrow">
            Step {stepIndex + 1} of {steps.length}
            {" — "}
            {eventTitle ?? form.title}
          </p>

          <h1 className="ul-wz-title">
            {field.label}
            {field.is_required && <span className="ul-wz-req"> *</span>}
          </h1>

          {field.help_text ? (
            <p className="ul-wz-sub">{field.help_text}</p>
          ) : (
            stepIndex === 0 &&
            form.description && <p className="ul-wz-sub">{form.description}</p>
          )}
        </div>

        {steps.length > 1 && (
          <div className="ul-wz-rail" aria-hidden>
            {steps.map((_, i) => (
              <span
                key={i}
                className={`ul-wz-tick${
                  i === stepIndex ? " is-on" : i < stepIndex ? " is-done" : ""
                }`}
              />
            ))}
          </div>
        )}

        {submitError && (
          <div className="ul-wizard-error" role="alert">
            {submitError}
          </div>
        )}

        <div className="ul-wz-body">
          {field && (
            <FormFieldControl
              key={field.id}
              field={field}
              value={values[field.slug]}
              otherValue={others[field.slug] ?? ""}
              error={errors[field.slug]}
              events={events}
              // The heading above already asks the question and carries the
              // hint, so the control renders the input alone.
              hideLabel
              onChange={(v) => setValue(field.slug, v)}
              onOtherChange={(v) =>
                setOthers((prev) => ({ ...prev, [field.slug]: v }))
              }
            />
          )}
        </div>

        {/* Back sits left as a quiet text link, Continue right as the primary —
            the reference layout, and it keeps the forward action in the same
            place on every step. */}
        <div className="ul-wz-nav">
          {stepIndex > 0 ? (
            <button type="button" className="ul-wz-back" onClick={back}>
              <i className="bi bi-chevron-left" />
              Back
            </button>
          ) : (
            <span />
          )}

          {isLast ? (
            <button
              type="button"
              className="ul-btn"
              onClick={submit}
              disabled={submitting}
            >
              <i className="bi bi-check-lg" />
              {submitting ? "Sending…" : (submitLabel ?? "Submit")}
            </button>
          ) : (
            <button type="button" className="ul-btn" onClick={next}>
              <i className="flaticon-fast-forward-double-right-arrows-symbol" />
              Continue
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
