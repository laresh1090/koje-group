"use client";

/**
 * A labelled on/off toggle for admin forms.
 *
 * Wraps a real checkbox rather than faking one with a div, so it stays
 * keyboard-operable and announces its checked state to screen readers.
 */
export default function AdminSwitch({
  id,
  label,
  hint,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="ul-switch-row">
      <div className="text">
        <strong>
          <label htmlFor={id} style={{ margin: 0, cursor: "pointer" }}>
            {label}
          </label>
        </strong>
        {hint && <small>{hint}</small>}
      </div>
      <span className="ul-switch">
        <input
          id={id}
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
        />
        <span className="track" />
      </span>
    </div>
  );
}
