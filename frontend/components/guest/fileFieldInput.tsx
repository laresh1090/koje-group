"use client";

import { useRef, useState } from "react";
import { ApiError, forms, type FormFieldDef } from "@/utils/api";

const ACCEPT_ATTR: Record<string, string> = {
  images: ".jpg,.jpeg,.png,.webp",
  documents: ".pdf,.doc,.docx",
  both: ".jpg,.jpeg,.png,.webp,.pdf,.doc,.docx",
};

const ACCEPT_HINT: Record<string, string> = {
  images: "JPG, PNG or WEBP",
  documents: "PDF or Word",
  both: "Image (JPG, PNG, WEBP), PDF or Word",
};

/** Matches FormField::MAX_FILE_KB on the server. */
const MAX_MB = 5;

/**
 * A "File upload" question.
 *
 * The file uploads as soon as it is picked; the answer handed to the form is
 * the token the server returns, so the form itself still submits plain JSON.
 */
export default function FileFieldInput({
  field,
  id,
  value,
  describedBy,
  onChange,
}: {
  field: FormFieldDef;
  id: string;
  value: string;
  describedBy?: string;
  onChange: (token: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [name, setName] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const accept = field.accept ?? "both";

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    if (file.size > MAX_MB * 1024 * 1024) {
      setError(`That file is too large. The limit is ${MAX_MB} MB.`);
      return;
    }
    setBusy(true);
    try {
      const res = await forms.uploadFile(field.id, file);
      setName(res.data.name);
      onChange(res.data.token);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.firstError() ?? err.message
          : "The upload failed. Please try again."
      );
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };

  const clear = () => {
    setName(null);
    onChange("");
  };

  return (
    <div className="koje-file">
      <input
        ref={input}
        id={id}
        type="file"
        className="koje-file-input"
        accept={ACCEPT_ATTR[accept]}
        aria-describedby={describedBy}
        onChange={(e) => pick(e.target.files?.[0])}
        disabled={busy}
      />

      {value && name ? (
        <div className="koje-file-chosen">
          <i className="bi bi-file-earmark-check" aria-hidden="true" />
          <span className="koje-file-name">{name}</span>
          <button type="button" onClick={() => input.current?.click()}>
            Change
          </button>
          <button type="button" onClick={clear} aria-label="Remove file">
            <i className="bi bi-x-lg" />
          </button>
        </div>
      ) : (
        <label htmlFor={id} className="koje-file-drop">
          <i className={`bi ${busy ? "bi-hourglass-split" : "bi-cloud-arrow-up"}`} aria-hidden="true" />
          <strong>{busy ? "Uploading…" : "Choose a file"}</strong>
          <small>
            {ACCEPT_HINT[accept]} · up to {MAX_MB} MB
          </small>
        </label>
      )}

      {error && <p className="ul-wq-err" role="alert">{error}</p>}
    </div>
  );
}
