"use client";

import { useEffect, useState } from "react";
import Modal from "./modal";
import FormFieldEditor from "./formFieldEditor";
import {
  admin,
  type FormFieldDef,
  type FormFieldPayload,
  type FormFieldType,
  type PerEventFormKind,
} from "@/utils/api";
import { successToast } from "@/utils/alert";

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

export const FORM_KIND_LABEL: Record<PerEventFormKind, string> = {
  event_registration: "Guest registration",
  popup_vendor: "Vendor registration",
};

/** Draft questions; new ones have negative ids until the event is saved. */
export type DraftQuestions = FormFieldDef[];

/** What the server expects when creating the event's form from a draft. */
export function draftToPayload(draft: DraftQuestions) {
  return draft.map((f) => ({
    slug: f.id > 0 ? f.slug : undefined,
    label: f.label,
    help_text: f.help_text,
    placeholder: f.placeholder,
    type: f.type,
    step: f.step,
    is_required: f.is_required,
    allows_other: f.allows_other,
    accept: f.type === "file" ? f.accept ?? "both" : null,
    options: f.options
      .filter((o) => o.is_active)
      .map((o) => ({ value: o.value || undefined, label: o.label })),
  }));
}

/**
 * Compose an event's guest or vendor questions before the event exists.
 *
 * Starts from the default form's questions. Nothing is saved here — the
 * draft is handed back to the event wizard, which creates the event's own
 * form from it when the event is created.
 */
export default function QuestionComposer({
  kind,
  draft,
  onChange,
  onClose,
}: {
  kind: PerEventFormKind;
  draft: DraftQuestions | null;
  onChange: (draft: DraftQuestions) => void;
  onClose: () => void;
}) {
  const [questions, setQuestions] = useState<DraftQuestions | null>(draft);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<FormFieldDef | "new" | null>(null);

  // First open: start from the default form's questions.
  useEffect(() => {
    if (questions) return;
    admin.forms
      .show(kind)
      .then((res) => setQuestions(res.data.fields))
      .catch(() => setError("Could not load the default questions."));
  }, [kind, questions]);

  const update = (next: DraftQuestions) => setQuestions(next);

  const move = (index: number, by: -1 | 1) => {
    if (!questions) return;
    const next = [...questions];
    const target = index + by;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    update(next);
  };

  const remove = (id: number) => {
    if (!questions) return;
    update(questions.filter((q) => q.id !== id));
    successToast("Question removed");
  };

  const save = async (payload: FormFieldPayload, field: FormFieldDef | null) => {
    if (!questions) return;
    const options = (payload.options ?? []).map((o, i) => {
      const before = field?.options.find((x) => x.id === o.id);
      return {
        id: o.id ?? -(Date.now() + i),
        value: before?.value ?? "",
        label: o.label,
        position: i,
        is_active: o.is_active ?? true,
      };
    });

    if (field) {
      update(
        questions.map((q) =>
          q.id === field.id
            ? {
                ...q,
                ...payload,
                // A system question keeps its type.
                type: q.is_system ? q.type : payload.type,
                help_text: payload.help_text ?? null,
                placeholder: payload.placeholder ?? null,
                options,
              }
            : q
        )
      );
    } else {
      update([
        ...questions,
        {
          id: -Date.now(),
          slug: "",
          label: payload.label,
          help_text: payload.help_text ?? null,
          placeholder: payload.placeholder ?? null,
          type: payload.type,
          step: payload.step,
          position: questions.length,
          is_required: payload.is_required,
          allows_other: payload.allows_other,
          accept: payload.accept ?? null,
          is_system: false,
          maps_to: null,
          options,
        },
      ]);
    }
    setEditing(null);
    successToast(field ? "Question updated" : "Question added");
  };

  const done = () => {
    if (questions) onChange(questions);
    onClose();
    successToast("Questions saved");
  };

  const steps = questions ? Math.max(1, ...questions.map((q) => q.step)) : 1;

  return (
    <>
      <Modal
        open
        onClose={onClose}
        eyebrow="Registration questions"
        title={FORM_KIND_LABEL[kind]}
        size="lg"
        // Holds unsaved questions: only Cancel / Save / × close it.
        dismissible={false}
        footer={
          <div className="koje-composer-foot">
            <button type="button" className="ul-btn ul-btn--outline" onClick={onClose}>
              Cancel
            </button>
            <button type="button" className="ul-btn" onClick={done} disabled={!questions}>
              <i className="bi bi-check-lg" aria-hidden="true" /> Save questions
            </button>
          </div>
        }
      >
        <p className="koje-composer-intro">
          Add, edit, reorder or remove questions. Questions marked{" "}
          <i className="bi bi-lock-fill" aria-hidden="true" /> are needed by the
          site — you can reword them, but not remove them.
        </p>

        {error && <div className="alert alert-danger">{error}</div>}
        {!questions && !error && <p>Loading questions…</p>}

        {questions && (
          <ol className="koje-composer-list">
            {questions.map((q, i) => (
              <li key={q.id} className="koje-composer-q">
                <span className="koje-composer-num">{i + 1}</span>
                <div className="koje-composer-body">
                  <strong>
                    {q.label}
                    {q.is_required && <span className="koje-composer-req"> *</span>}
                  </strong>
                  <span className="koje-composer-meta">
                    {TYPE_LABELS[q.type]}
                    {q.options.filter((o) => o.is_active).length > 0 &&
                      ` · ${q.options.filter((o) => o.is_active).length} choices`}
                    {q.is_system && (
                      <>
                        {" · "}
                        <i className="bi bi-lock-fill" aria-hidden="true" /> Required by the site
                      </>
                    )}
                  </span>
                </div>
                <div className="koje-composer-actions">
                  <button type="button" title="Move up" onClick={() => move(i, -1)} disabled={i === 0}>
                    <i className="bi bi-arrow-up" />
                  </button>
                  <button
                    type="button"
                    title="Move down"
                    onClick={() => move(i, 1)}
                    disabled={i === questions.length - 1}
                  >
                    <i className="bi bi-arrow-down" />
                  </button>
                  <button type="button" title="Edit" onClick={() => setEditing(q)}>
                    <i className="bi bi-pencil" />
                  </button>
                  {!q.is_system && (
                    <button type="button" title="Delete" className="is-danger" onClick={() => remove(q.id)}>
                      <i className="bi bi-trash" />
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ol>
        )}

        {questions && (
          <button type="button" className="koje-composer-add" onClick={() => setEditing("new")}>
            <i className="bi bi-plus-lg" aria-hidden="true" /> Add a question
          </button>
        )}
      </Modal>

      {editing && (
        <FormFieldEditor
          field={editing === "new" ? null : editing}
          stepCount={steps}
          onCancel={() => setEditing(null)}
          onSave={save}
        />
      )}
    </>
  );
}
