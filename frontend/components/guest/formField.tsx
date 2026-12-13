"use client";

import type { FormFieldDef } from "@/utils/api";
import FileFieldInput from "./fileFieldInput";

export type FieldValue = string | string[];

/**
 * Renders one admin-defined question.
 *
 * Everything about the control — its type, whether it is required, its options,
 * whether it offers an "Other" box — comes from the definition, so a question
 * the admin adds appears here with no code change.
 */
export default function FormFieldControl({
  field,
  value,
  otherValue,
  error,
  events,
  hideLabel = false,
  onChange,
  onOtherChange,
}: {
  field: FormFieldDef;
  value: FieldValue | undefined;
  otherValue: string;
  error?: string;
  /** Choices for a field of type "event", fetched by the wizard. */
  events: { id: number; title: string; slug: string }[];
  /**
   * Set when the question is already the page heading, as in the wizard. The
   * label is still rendered for screen readers — visually hiding it, rather
   * than dropping it, keeps the input properly named.
   */
  hideLabel?: boolean;
  onChange: (next: FieldValue) => void;
  onOtherChange: (next: string) => void;
}) {
  const id = `f-${field.slug}`;
  // Only reference the hint when this component actually renders it — when the
  // wizard owns the heading it renders the hint too, and pointing at an id that
  // is not here would leave the input describing nothing.
  const describedBy = [
    field.help_text && !hideLabel ? `${id}-help` : null,
    error ? `${id}-err` : null,
  ]
    .filter(Boolean)
    .join(" ");

  const selected = Array.isArray(value) ? value : [];
  const single = Array.isArray(value) ? "" : value ?? "";

  const toggle = (optionValue: string) =>
    onChange(
      selected.includes(optionValue)
        ? selected.filter((v) => v !== optionValue)
        : [...selected, optionValue]
    );

  // "Other" is a sentinel rather than a stored option, so the free-text box is
  // shown when it is picked and its own answer travels in a separate key.
  const otherPicked = field.allows_other
    ? field.type === "checkbox"
      ? selected.includes("other")
      : single === "other"
    : false;

  const options = [
    ...field.options.map((o) => ({ value: o.value, label: o.label })),
    ...(field.allows_other ? [{ value: "other", label: "Other" }] : []),
  ];

  const shared = {
    id,
    "aria-describedby": describedBy || undefined,
    "aria-invalid": error ? true : undefined,
    placeholder: field.placeholder ?? undefined,
  };

  return (
    <div className={`ul-wq${error ? " ul-wq--error" : ""}`}>
      <label
        className={hideLabel ? "ul-sr-only" : "ul-wq-label"}
        htmlFor={id}
      >
        {field.label}
        {field.is_required && !hideLabel && <span className="req"> *</span>}
      </label>

      {field.help_text && !hideLabel && (
        <p className="ul-wq-help" id={`${id}-help`}>
          {field.help_text}
        </p>
      )}

      {field.type === "textarea" && (
        <textarea
          {...shared}
          rows={4}
          value={single}
          onChange={(e) => onChange(e.target.value)}
        />
      )}

      {field.type === "select" && (
        <select {...shared} value={single} onChange={(e) => onChange(e.target.value)}>
          <option value="">Select an option…</option>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      )}

      {field.type === "event" && (
        <select {...shared} value={single} onChange={(e) => onChange(e.target.value)}>
          {/* The empty value has always meant "no particular event", but read
              as an unanswered prompt. Naming it lets someone choose it on
              purpose rather than wondering whether the field is required. */}
          <option value="">
            {events.length === 0
              ? "No events available"
              : "No particular event — happy to help generally"}
          </option>
          {events.map((e) => (
            <option key={e.id} value={String(e.id)}>
              {e.title}
            </option>
          ))}
        </select>
      )}

      {(field.type === "radio" || field.type === "checkbox") && (
        <div className="ul-wq-opts" role="group" aria-labelledby={id}>
          {options.map((o) => {
            const checked =
              field.type === "checkbox"
                ? selected.includes(o.value)
                : single === o.value;

            return (
              <label
                key={o.value}
                className={`ul-opt${checked ? " is-on" : ""}`}
              >
                <input
                  type={field.type === "checkbox" ? "checkbox" : "radio"}
                  name={id}
                  value={o.value}
                  checked={checked}
                  onChange={() =>
                    field.type === "checkbox" ? toggle(o.value) : onChange(o.value)
                  }
                />
                <span className="box" aria-hidden />
                <span className="txt">{o.label}</span>
              </label>
            );
          })}
        </div>
      )}

      {field.type === "file" && (
        <FileFieldInput
          field={field}
          id={id}
          value={single}
          describedBy={describedBy || undefined}
          onChange={(token) => onChange(token)}
        />
      )}

      {/* Plain single-line inputs: text, email, tel, number, date. */}
      {["text", "email", "tel", "number", "date"].includes(field.type) && (
        <input
          {...shared}
          type={field.type}
          value={single}
          onChange={(e) => onChange(e.target.value)}
        />
      )}

      {otherPicked && (
        <input
          type="text"
          className="ul-wq-other"
          value={otherValue}
          onChange={(e) => onOtherChange(e.target.value)}
          placeholder="Please tell us more"
          aria-label={`${field.label} — other`}
        />
      )}

      {error && (
        <p className="ul-wq-err" id={`${id}-err`} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
