"use client";

import { useEffect, useState } from "react";
import { Modal } from "react-bootstrap";
import {
  ApiError,
  events as eventsApi,
  forms,
  type FormAnswerPayload,
  type FormDefinition,
} from "@/utils/api";
import { successAlert } from "@/utils/alert";
import FormFieldControl, { type FieldValue } from "./formField";
import { useEventActions } from "./eventActionsContext";

type Props = {
  slug: string;
  title: string;
  isFull: boolean;
  /** Guest registration (default) or, on a pop-up market, vendor registration. */
  kind?: "guest" | "vendor";
  /** Vendor mode: the event's own thank-you wording, which beats the form's. */
  successTitle?: string | null;
  successBody?: string | null;
};

/**
 * The registration modal only. Its triggers live in EventActionButtons, which
 * the hero and the closing CTA band both render, so Register / Support /
 * Volunteer stay one consistent group wherever they appear.
 *
 * The questions come from the admin-editable "event_registration" form, so a
 * question added under Admin → Forms appears here with no code change. All of
 * them are shown on one screen — a registration is short enough not to need
 * the wizard's one-question-per-page flow.
 */
export default function EventRegisterModal({ slug, title, isFull, kind = "guest", successTitle, successBody }: Props) {
  const vendorMode = kind === "vendor";
  const { panel, close } = useEventActions();
  const [form, setForm] = useState<FormDefinition | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [values, setValues] = useState<Record<string, FieldValue>>({});
  const [others, setOthers] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<"idle" | "submitting">("idle");
  const [error, setError] = useState<string | null>(null);

  const isOpen = panel === (vendorMode ? "vendor" : "register");

  // Fetched on first open rather than on page load: most visitors never open
  // the modal, and the event page is the busiest public page there is.
  useEffect(() => {
    if (!isOpen || form) return;
    let active = true;
    // This event's own registration form if it has one, else the default.
    forms
      .showForEvent(slug, vendorMode ? "popup_vendor" : "event_registration")
      .then((res) => {
        if (!active) return;
        setForm(res.data);
        setLoadError(null);
      })
      .catch(
        () =>
          active &&
          setLoadError(
            "The registration form could not be loaded. Please refresh to try again."
          )
      );
    return () => {
      active = false;
    };
  }, [isOpen, form, slug, vendorMode]);

  const setValue = (fieldSlug: string, next: FieldValue) => {
    setValues((prev) => ({ ...prev, [fieldSlug]: next }));
    setErrors((prev) => {
      if (!prev[fieldSlug]) return prev;
      const rest = { ...prev };
      delete rest[fieldSlug];
      return rest;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;

    // Client-side required check. The server validates again regardless.
    const found: Record<string, string> = {};
    for (const field of form.fields) {
      if (!field.is_required) continue;
      const v = values[field.slug];
      if (v === undefined || v === "" || (Array.isArray(v) && v.length === 0)) {
        found[field.slug] = `${field.label} is required.`;
      }
    }
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    const payload: FormAnswerPayload = { ...values };
    for (const field of form.fields) {
      if (field.allows_other && others[field.slug]) {
        payload[`${field.slug}_other`] = others[field.slug];
      }
    }

    setStatus("submitting");
    setError(null);
    try {
      if (vendorMode) {
        await forms.submitForEvent(slug, form.key, payload);
      } else {
        await eventsApi.register(slug, payload);
      }
      setValues({});
      setOthers({});
      setStatus("idle");
      close();
      await successAlert(
        successTitle || form.success_title || (vendorMode ? "Application received! 🎉" : "You're registered! 🎉"),
        successBody ||
          form.success_body ||
          (vendorMode
            ? `Thanks for applying to sell at ${title}. We'll review every brand and email you if you're selected, with a link to pay your vendor fee.`
            : `Thanks for registering for ${title}. A confirmation email is on its way, and we'll remind you before the event.`)
      );
    } catch (err) {
      if (err instanceof ApiError && err.errors) {
        const mapped: Record<string, string> = {};
        for (const [key, messages] of Object.entries(err.errors)) {
          mapped[key.split(".")[0]] = messages[0];
        }
        setErrors(mapped);
      }
      setError(
        err instanceof ApiError
          ? err.firstError() ?? err.message
          : "Something went wrong. Please try again."
      );
      setStatus("idle");
    }
  };

  return (
    <Modal show={isOpen} onHide={close} centered>
      <Modal.Body className="ul-event-modal-body">
        <button
          type="button"
          className="ul-event-modal-close"
          aria-label="Close"
          onClick={close}
        >
          <i className="bi bi-x-lg" />
        </button>

        <h3 className="ul-event-modal-title">
          {vendorMode ? `Become a vendor at ${title}` : `Register for ${title}`}
        </h3>
        <p className="ul-event-modal-subtitle">
          {vendorMode
            ? form?.description || "Tell us about your brand. If you're selected, we'll email you a link to pay your vendor fee."
            : isFull
              ? "This event is at capacity, but you can still register. We'll confirm your place by email."
              : form?.description || "Fill in your details and we'll save your spot."}
        </p>

        {loadError ? (
          <p style={{ color: "var(--ttRed)" }}>{loadError}</p>
        ) : !form ? (
          <p>Loading…</p>
        ) : (
          <form onSubmit={handleSubmit} className="ul-sform" noValidate>
            {form.fields.map((field) => (
              <FormFieldControl
                key={field.id}
                field={field}
                value={values[field.slug]}
                otherValue={others[field.slug] ?? ""}
                error={errors[field.slug]}
                events={[]}
                onChange={(next) => setValue(field.slug, next)}
                onOtherChange={(next) =>
                  setOthers((prev) => ({ ...prev, [field.slug]: next }))
                }
              />
            ))}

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
              {status === "submitting"
                ? vendorMode ? "Sending…" : "Registering…"
                : vendorMode ? "Apply as Vendor" : "Register Now"}
            </button>
          </form>
        )}
      </Modal.Body>
    </Modal>
  );
}
