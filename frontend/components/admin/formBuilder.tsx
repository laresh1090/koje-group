"use client";

import { useEffect, useState } from "react";
import {
  admin,
  ApiError,
  type FormDefinition,
  type FormFieldDef,
  type FormFieldPayload,
  type FormFieldType,
} from "@/utils/api";
import { successToast } from "@/utils/alert";
import FormFieldEditor from "./formFieldEditor";

const TYPE_LABELS: Record<FormFieldType, string> = {
  text: "Short text",
  textarea: "Paragraph",
  email: "Email address",
  tel: "Phone number",
  number: "Number",
  date: "Date",
  select: "Dropdown",
  radio: "Single choice",
  checkbox: "Multiple choice",
  event: "Event picker",
  file: "File upload",
};

/**
 * Where each form is reachable publicly. A form with no entry here has no
 * single URL — feedback lives at /events/{slug}/feedback, one per event — so
 * it gets no "View live form" link rather than a wrong one.
 */
const LIVE_URLS: Record<string, string> = {
  questionnaire: "/support/questionnaire",
  volunteer: "/volunteer",
};

/**
 * The form builder — questions and options, editable like a Google Form.
 *
 * Two rules the UI has to make visible, because the server enforces them and a
 * silent failure would be baffling:
 *  - a question's answer key is fixed once created, so the label can be
 *    reworded freely but the stored data never moves;
 *  - system questions (name, email) cannot be deleted, because the site reads
 *    their answers to link supporters and send confirmations.
 */
export default function FormBuilder({ formKey }: { formKey: string }) {
  const [form, setForm] = useState<FormDefinition | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  /** Which field is open in the editor; "new" means the add-question panel. */
  const [editing, setEditing] = useState<FormFieldDef | "new" | null>(null);

  const [meta, setMeta] = useState({
    title: "",
    description: "",
    success_title: "",
    success_body: "",
  });

  const load = () =>
    admin.forms
      .show(formKey)
      .then((res) => {
        setForm(res.data);
        setMeta({
          title: res.data.title,
          description: res.data.description ?? "",
          success_title: res.data.success_title,
          success_body: res.data.success_body ?? "",
        });
        setError(null);
      })
      .catch(() => setError("Failed to load this form."))
      .finally(() => setLoading(false));

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formKey]);

  const saveMeta = async () => {
    setSaving(true);
    setError(null);
    try {
      await admin.forms.update(formKey, {
        title: meta.title,
        description: meta.description || null,
        success_title: meta.success_title,
        success_body: meta.success_body || null,
      });
      successToast("Form details saved");
      await load();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.firstError() ?? err.message
          : "Could not save."
      );
    } finally {
      setSaving(false);
    }
  };

  const saveField = async (payload: FormFieldPayload, field: FormFieldDef | null) => {
    if (field) {
      await admin.forms.updateField(field.id, payload);
    } else {
      await admin.forms.createField(formKey, payload);
    }
    setEditing(null);
    successToast(field ? "Question updated" : "Question added");
    await load();
  };

  const removeField = async (field: FormFieldDef) => {
    // window.confirm matches the other admin tables in this app.
    const ok = window.confirm(
      `Delete “${field.label}”?\n\nAnswers already given to this question are kept, but it will no longer be asked.`
    );
    if (!ok) return;

    try {
      await admin.forms.deleteField(field.id);
      successToast("Question deleted");
      await load();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.firstError() ?? err.message
          : "Could not delete that question."
      );
    }
  };

  /**
   * Move a question up or down within the whole ordered list.
   *
   * Crossing a step boundary moves it to the neighbouring step rather than
   * refusing — that is how a question gets reassigned without a separate
   * "which step" control.
   */
  const move = async (index: number, direction: -1 | 1) => {
    if (!form) return;
    const target = index + direction;
    if (target < 0 || target >= form.fields.length) return;

    const next = [...form.fields];
    const [moved] = next.splice(index, 1);
    // Adopt the step of whatever it lands beside, so a move across a boundary
    // reassigns the step instead of leaving an orphan.
    moved.step = form.fields[target].step;
    next.splice(target, 0, moved);

    // Positions are renumbered per step, since the API stores them that way.
    const perStep = new Map<number, number>();
    const payload = next.map((f) => {
      const position = perStep.get(f.step) ?? 0;
      perStep.set(f.step, position + 1);
      return { id: f.id, step: f.step, position };
    });

    setForm({ ...form, fields: next });

    try {
      await admin.forms.reorder(formKey, payload);
      successToast("Order saved");
      await load();
    } catch {
      setError("Could not save the new order.");
      await load();
    }
  };

  if (loading) return <p>Loading form…</p>;
  if (!form) {
    return <p style={{ color: "var(--ttRed)" }}>{error ?? "Not found."}</p>;
  }

  // Grouped for display only — the source of truth is each field's own `step`.
  const steps = [...new Set(form.fields.map((f) => f.step))].sort((a, b) => a - b);

  return (
    <div className="ul-admin-card ul-sform">
      <div className="ul-admin-header">
        <h1>{form.title}</h1>
        {form.event && (
          <a
            href={`/admin/events/${form.event.slug}/forms`}
            className="ul-btn ul-btn--sm ul-btn--outline"
          >
            <i className="bi bi-arrow-left" /> Back to event forms
          </a>
        )}
        {/* Per-event forms have no single public URL, so they get no link
            rather than a wrong one — an unlisted key used to fall through to
            the questionnaire page. */}
        <a
          href={LIVE_URLS[formKey] ?? "#"}
          target="_blank"
          rel="noreferrer"
          className="ul-btn ul-btn--sm ul-btn--outline"
          hidden={!LIVE_URLS[formKey]}
        >
          <i className="bi bi-box-arrow-up-right" />
          View live form
        </a>
      </div>

      {form.event && (
        <p className="ul-admin-note">
          <i className="bi bi-info-circle" /> This is the form for{" "}
          <strong>{form.event.title}</strong> only. Changes here don&rsquo;t
          affect the default form or any other event.
        </p>
      )}

      {error && <div className="ul-admin-error">{error}</div>}

      {/* ---- Wording ---- */}
      <fieldset className="ul-fset">
        <div className="ul-fset-head">
          <span className="ul-fset-num">
            <i className="bi bi-pencil" />
          </span>
          <div>
            <h3>Wording</h3>
            <p>The heading people see, and what they read after submitting.</p>
          </div>
        </div>

        <div className="form-group">
          <label htmlFor="fb-title">Form title *</label>
          <input
            id="fb-title"
            type="text"
            value={meta.title}
            onChange={(e) => setMeta({ ...meta, title: e.target.value })}
          />
        </div>

        <div className="form-group">
          <label htmlFor="fb-desc">Introduction</label>
          <textarea
            id="fb-desc"
            rows={3}
            value={meta.description}
            onChange={(e) => setMeta({ ...meta, description: e.target.value })}
          />
          <small>Shown under the title on the first step.</small>
        </div>

        <div className="row ul-bs-row">
          <div className="col-md-6 form-group">
            <label htmlFor="fb-stitle">Thank-you heading *</label>
            <input
              id="fb-stitle"
              type="text"
              value={meta.success_title}
              onChange={(e) =>
                setMeta({ ...meta, success_title: e.target.value })
              }
            />
          </div>
          <div className="col-md-6 form-group">
            <label htmlFor="fb-sbody">Thank-you message</label>
            <textarea
              id="fb-sbody"
              rows={2}
              value={meta.success_body}
              onChange={(e) =>
                setMeta({ ...meta, success_body: e.target.value })
              }
            />
          </div>
        </div>

        <div className="ul-admin-panel-actions">
          <button
            type="button"
            className="ul-btn ul-btn--sm"
            onClick={saveMeta}
            disabled={saving}
          >
            <i className="bi bi-check-lg" />
            {saving ? "Saving…" : "Save wording"}
          </button>
        </div>
      </fieldset>

      {/* ---- Questions ---- */}
      <fieldset className="ul-fset">
        <div className="ul-fset-head">
          <span className="ul-fset-num">
            <i className="bi bi-list-check" />
          </span>
          <div>
            <h3>Questions</h3>
            <p>
              Grouped into steps — each step is one screen of the form. Move a
              question past a step divider to reassign it.
            </p>
          </div>
        </div>

        {steps.map((step) => (
          <div className="ul-fb-step" key={step}>
            <div className="ul-fb-step-head">
              <span className="ul-fb-step-badge">Step {step}</span>
              <span className="ul-fb-step-rule" />
            </div>

            {form.fields
              .filter((f) => f.step === step)
              .map((field) => {
                const index = form.fields.indexOf(field);

                return (
                  <div className="ul-fb-row" key={field.id}>
                    <div className="ul-fb-move">
                      <button
                        type="button"
                        onClick={() => move(index, -1)}
                        disabled={index === 0}
                        aria-label={`Move ${field.label} up`}
                      >
                        <i className="bi bi-chevron-up" />
                      </button>
                      <button
                        type="button"
                        onClick={() => move(index, 1)}
                        disabled={index === form.fields.length - 1}
                        aria-label={`Move ${field.label} down`}
                      >
                        <i className="bi bi-chevron-down" />
                      </button>
                    </div>

                    <div className="ul-fb-main">
                      <div className="ul-fb-label">
                        {field.label}
                        {field.is_required && (
                          <span className="ul-fb-req" title="Required">
                            *
                          </span>
                        )}
                      </div>
                      <div className="ul-fb-meta">
                        <span className="ul-fb-type">
                          {TYPE_LABELS[field.type]}
                        </span>
                        {field.options.length > 0 && (
                          <span>{field.options.length} options</span>
                        )}
                        {field.allows_other && <span>allows “Other”</span>}
                        {field.is_system && (
                          <span
                            className="ul-fb-sys"
                            title="The site reads this answer, so it cannot be deleted"
                          >
                            <i className="bi bi-lock-fill" /> built-in
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="ul-admin-row-actions">
                      <button
                        type="button"
                        className="ul-btn ul-btn--sm ul-btn--outline"
                        onClick={() => setEditing(field)}
                      >
                        Edit
                      </button>
                      {!field.is_system && (
                        <button
                          type="button"
                          className="ul-btn ul-btn--sm ul-btn--outline ul-btn--danger-text"
                          onClick={() => removeField(field)}
                          aria-label={`Delete ${field.label}`}
                        >
                          <i className="bi bi-trash" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
          </div>
        ))}

        <div className="ul-admin-panel-actions" style={{ marginTop: 16 }}>
          <button
            type="button"
            className="ul-btn ul-btn--sm"
            onClick={() => setEditing("new")}
          >
            <i className="bi bi-plus-lg" />
            Add question
          </button>
        </div>
      </fieldset>

      {editing && (
        <FormFieldEditor
          field={editing === "new" ? null : editing}
          stepCount={steps.length}
          onCancel={() => setEditing(null)}
          onSave={saveField}
        />
      )}
    </div>
  );
}
