"use client";

import { useState } from "react";
import { Modal } from "react-bootstrap";
import {
  ApiError,
  type FormFieldDef,
  type FormFieldPayload,
  type FormFieldType,
  type FileAccept,
} from "@/utils/api";
import AdminSwitch from "./adminSwitch";

const TYPES: { value: FormFieldType; label: string; hint: string }[] = [
  { value: "text", label: "Short text", hint: "A single line — names, titles" },
  { value: "textarea", label: "Paragraph", hint: "A longer written answer" },
  { value: "email", label: "Email address", hint: "Checked for a valid address" },
  { value: "tel", label: "Phone number", hint: "A telephone number" },
  { value: "number", label: "Number", hint: "Digits only" },
  { value: "date", label: "Date", hint: "A date picker" },
  { value: "select", label: "Dropdown", hint: "Pick one from a list" },
  { value: "radio", label: "Single choice", hint: "Pick one, all shown" },
  { value: "checkbox", label: "Multiple choice", hint: "Pick any number" },
  { value: "event", label: "Event picker", hint: "Choose one of your events" },
  { value: "file", label: "File upload", hint: "An image or document, up to 5 MB" },
];

const ACCEPTS: { value: FileAccept; label: string }[] = [
  { value: "both", label: "Images or documents" },
  { value: "images", label: "Images only (JPG, PNG, WEBP)" },
  { value: "documents", label: "Documents only (PDF, Word)" },
];

const CHOICE_TYPES: FormFieldType[] = ["select", "radio", "checkbox"];

type OptionDraft = { id?: number; label: string; is_active: boolean };

/**
 * Add or edit one question.
 *
 * The answer key is never editable here. On create the server derives it from
 * the label; from then on it is frozen, because every stored answer references
 * it. That is why relabelling a question is safe and always allowed.
 */
export default function FormFieldEditor({
  field,
  stepCount,
  onCancel,
  onSave,
}: {
  /** null when adding a new question. */
  field: FormFieldDef | null;
  stepCount: number;
  onCancel: () => void;
  onSave: (payload: FormFieldPayload, field: FormFieldDef | null) => Promise<void>;
}) {
  const [form, setForm] = useState({
    label: field?.label ?? "",
    help_text: field?.help_text ?? "",
    placeholder: field?.placeholder ?? "",
    type: field?.type ?? ("text" as FormFieldType),
    step: field?.step ?? 1,
    is_required: field?.is_required ?? false,
    allows_other: field?.allows_other ?? false,
    accept: (field?.accept ?? "both") as FileAccept,
  });

  const [options, setOptions] = useState<OptionDraft[]>(
    field?.options.map((o) => ({
      id: o.id,
      label: o.label,
      is_active: o.is_active,
    })) ?? []
  );

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isChoice = CHOICE_TYPES.includes(form.type);
  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const setOption = (index: number, label: string) =>
    setOptions((prev) =>
      prev.map((o, i) => (i === index ? { ...o, label } : o))
    );

  const addOption = () =>
    setOptions((prev) => [...prev, { label: "", is_active: true }]);

  const removeOption = (index: number) =>
    setOptions((prev) => {
      const option = prev[index];
      // An option that has already been saved may be referenced by stored
      // answers, so it is retired rather than removed — the server would
      // deactivate it anyway, and hiding it here would misrepresent that.
      if (option.id) {
        return prev.map((o, i) =>
          i === index ? { ...o, is_active: false } : o
        );
      }
      return prev.filter((_, i) => i !== index);
    });

  const restoreOption = (index: number) =>
    setOptions((prev) =>
      prev.map((o, i) => (i === index ? { ...o, is_active: true } : o))
    );

  const submit = async () => {
    setError(null);

    if (!form.label.trim()) {
      setError("Give the question a label.");
      return;
    }

    const live = options.filter((o) => o.label.trim());
    if (isChoice && live.filter((o) => o.is_active).length === 0) {
      setError("A choice question needs at least one active option.");
      return;
    }

    setSaving(true);
    try {
      await onSave(
        {
          label: form.label.trim(),
          help_text: form.help_text.trim() || null,
          placeholder: form.placeholder.trim() || null,
          type: form.type,
          step: form.step,
          is_required: form.is_required,
          allows_other: isChoice && form.allows_other,
          accept: form.type === "file" ? form.accept : null,
          options: isChoice ? live : [],
        },
        field
      );
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.firstError() ?? err.message
          : "Could not save this question."
      );
      setSaving(false);
    }
  };

  return (
    <Modal show onHide={onCancel} centered size="lg" backdrop="static">
      <Modal.Body className="ul-admin-modal ul-sform">
        <button
          type="button"
          className="ul-event-modal-close"
          aria-label="Close"
          onClick={onCancel}
        >
          <i className="bi bi-x-lg" />
        </button>

        <h3 className="ul-admin-modal-title">
          {field ? "Edit question" : "Add a question"}
        </h3>

        {error && <div className="ul-admin-error">{error}</div>}

        <div className="form-group">
          <label htmlFor="fe-label">Question *</label>
          <input
            id="fe-label"
            type="text"
            value={form.label}
            onChange={(e) => set("label", e.target.value)}
            placeholder="e.g. What motivated you to give?"
          />
          {field && (
            <small>
              Rewording this is safe — answers already collected stay attached.
            </small>
          )}
        </div>

        <div className="form-group">
          <label htmlFor="fe-help">Description *</label>
          <input
            id="fe-help"
            type="text"
            value={form.help_text}
            onChange={(e) => set("help_text", e.target.value)}
            placeholder="e.g. So we know who to thank."
          />
          {/* Not enforced by the server — an existing question with no
              description must still be editable — but every question on the
              live forms has one, and a new one without it looks unfinished. */}
          {form.help_text.trim() ? (
            <small>Shown under the question on the form.</small>
          ) : (
            <small className="is-warn">
              Every other question has a description. Add one so this step does
              not read as abrupt.
            </small>
          )}
        </div>

        <div className="row ul-bs-row">
          <div className="col-md-7 form-group">
            <label htmlFor="fe-type">Answer type *</label>
            <select
              id="fe-type"
              value={form.type}
              onChange={(e) => set("type", e.target.value as FormFieldType)}
              disabled={field?.is_system}
            >
              {TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label} — {t.hint}
                </option>
              ))}
            </select>
            {field?.is_system && (
              <small>
                Built-in questions keep their type: the site reads this answer.
              </small>
            )}
          </div>

          <div className="col-md-5 form-group">
            <label htmlFor="fe-step">Step</label>
            <select
              id="fe-step"
              value={form.step}
              onChange={(e) => set("step", Number(e.target.value))}
            >
              {/* One past the current count, so a question can start a new step. */}
              {Array.from({ length: Math.max(stepCount + 1, 1) }, (_, i) => (
                <option key={i + 1} value={i + 1}>
                  Step {i + 1}
                  {i + 1 > stepCount ? " (new)" : ""}
                </option>
              ))}
            </select>
          </div>
        </div>

        {form.type === "file" && (
          <div className="form-group">
            <label htmlFor="fe-accept">Allowed files</label>
            <select
              id="fe-accept"
              value={form.accept}
              onChange={(e) => set("accept", e.target.value as FileAccept)}
            >
              {ACCEPTS.map((a) => (
                <option key={a.value} value={a.value}>
                  {a.label}
                </option>
              ))}
            </select>
            <small>Up to 5 MB per file. Only admins can open uploaded files.</small>
          </div>
        )}

        {!isChoice && form.type !== "event" && form.type !== "file" && (
          <div className="form-group">
            <label htmlFor="fe-ph">Placeholder</label>
            <input
              id="fe-ph"
              type="text"
              value={form.placeholder}
              onChange={(e) => set("placeholder", e.target.value)}
              placeholder="Faint example text inside the box"
            />
          </div>
        )}

        {isChoice && (
          <div className="form-group">
            <label>Options *</label>
            <small style={{ marginBottom: 10, display: "block" }}>
              Renaming an option updates it everywhere, including past
              responses. Removing a saved option retires it instead of deleting
              it, so old answers still read correctly.
            </small>

            {options.map((option, i) => (
              <div
                className={`ul-repeat-row${option.is_active ? "" : " is-retired"}`}
                key={option.id ?? `new-${i}`}
              >
                <input
                  type="text"
                  value={option.label}
                  onChange={(e) => setOption(i, e.target.value)}
                  placeholder={`Option ${i + 1}`}
                  aria-label={`Option ${i + 1}`}
                  disabled={!option.is_active}
                />
                {option.is_active ? (
                  <button
                    type="button"
                    className="ul-btn ul-btn--sm ul-btn--outline"
                    onClick={() => removeOption(i)}
                    aria-label={`Remove option ${i + 1}`}
                  >
                    <i className="bi bi-trash" />
                  </button>
                ) : (
                  <button
                    type="button"
                    className="ul-btn ul-btn--sm ul-btn--outline"
                    onClick={() => restoreOption(i)}
                  >
                    Restore
                  </button>
                )}
              </div>
            ))}

            <button
              type="button"
              className="ul-btn ul-btn--sm ul-btn--outline"
              onClick={addOption}
            >
              <i className="bi bi-plus-lg" /> Add option
            </button>
          </div>
        )}

        <div style={{ marginTop: 6 }}>
          <AdminSwitch
            id="fe-required"
            label="Required"
            hint="People cannot move past this step without answering."
            checked={form.is_required}
            onChange={(v) => set("is_required", v)}
          />

          {isChoice && (
            <AdminSwitch
              id="fe-other"
              label="Offer an “Other” box"
              hint="Adds an Other choice with a free-text field beside it."
              checked={form.allows_other}
              onChange={(v) => set("allows_other", v)}
            />
          )}
        </div>

        <div className="ul-admin-panel-actions" style={{ marginTop: 20 }}>
          <button
            type="button"
            className="ul-btn ul-btn--sm"
            onClick={submit}
            disabled={saving}
          >
            <i className="bi bi-check-lg" />
            {saving ? "Saving…" : field ? "Save question" : "Add question"}
          </button>
          <button
            type="button"
            className="ul-btn ul-btn--sm ul-btn--outline"
            onClick={onCancel}
          >
            Cancel
          </button>
        </div>
      </Modal.Body>
    </Modal>
  );
}
