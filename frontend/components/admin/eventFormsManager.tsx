"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  admin,
  ApiError,
  type FormDefinition,
  type PerEventFormKind,
} from "@/utils/api";
import { errorAlert, successToast } from "@/utils/alert";

type Row = {
  kind: PerEventFormKind;
  customised: boolean;
  form: FormDefinition | null;
  responses: number;
};

const LABELS: Record<PerEventFormKind, { title: string; blurb: string; icon: string }> = {
  event_registration: {
    title: "Guest registration",
    blurb: "What guests are asked when they register for this event.",
    icon: "bi-person-check",
  },
  popup_vendor: {
    title: "Vendor registration",
    blurb: "What vendors are asked when they apply for a stall at this pop-up market.",
    icon: "bi-shop",
  },
};

/**
 * One event's guest and vendor forms. Each either uses the default (Admin →
 * Forms) or the event's own copy, which is built in the same Google-Form-style
 * editor and only affects this event.
 */
export default function EventFormsManager({
  slug,
  embedded = false,
}: {
  slug: string;
  /** Rendered inside the event editor: no page header or intro. */
  embedded?: boolean;
}) {
  const router = useRouter();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<PerEventFormKind | null>(null);

  const load = useCallback(() => {
    admin.forms
      .forEvent(slug)
      .then((res) => setRows(res.data))
      .catch(() => setError("We could not load this event's forms."));
  }, [slug]);

  useEffect(load, [load]);

  const customise = async (kind: PerEventFormKind) => {
    setBusy(kind);
    try {
      const res = await admin.forms.customiseForEvent(slug, kind);
      successToast("Custom form created — now edit its questions");
      router.push(`/admin/forms/${res.data.key}`);
    } catch (e) {
      errorAlert("Could not create the form", e instanceof ApiError ? e.message : undefined);
      setBusy(null);
    }
  };

  const reset = async (kind: PerEventFormKind) => {
    if (!window.confirm("Remove this event's own questions and go back to the default form?")) return;
    setBusy(kind);
    try {
      await admin.forms.resetForEvent(slug, kind);
      successToast("Back to the default form");
      load();
    } catch (e) {
      errorAlert("Could not reset", e instanceof ApiError ? e.message : undefined);
    } finally {
      setBusy(null);
    }
  };

  const renderRow = (row: Row) => {
          const label = LABELS[row.kind];
          return (
            <div className="col-md-6" key={row.kind}>
              <div className="ul-form-card">
                <div className="icon">
                  <i className={`bi ${label.icon}`} />
                </div>
                <h3>{label.title}</h3>
                <p>{label.blurb}</p>
                <p>
                  {row.customised ? (
                    <strong>
                      <i className="bi bi-check-circle-fill" /> Custom form for this event
                      {" · "}
                      {row.form?.fields?.length ?? 0} questions · {row.responses}{" "}
                      {row.responses === 1 ? "response" : "responses"}
                    </strong>
                  ) : (
                    <span>Using the default form.</span>
                  )}
                </p>

                <div className="ul-admin-panel-actions">
                  {row.customised && row.form ? (
                    <>
                      <Link href={`/admin/forms/${row.form.key}`} className="ul-btn ul-btn--sm">
                        <i className="bi bi-pencil" /> Edit questions
                      </Link>
                      {row.responses === 0 && (
                        <button
                          type="button"
                          className="ul-btn ul-btn--sm ul-btn--outline"
                          disabled={busy === row.kind}
                          onClick={() => reset(row.kind)}
                        >
                          <i className="bi bi-arrow-counterclockwise" /> Use default
                        </button>
                      )}
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        className="ul-btn ul-btn--sm"
                        disabled={busy === row.kind}
                        onClick={() => customise(row.kind)}
                      >
                        <i className="bi bi-ui-checks" />{" "}
                        {busy === row.kind ? "Creating…" : "Customise for this event"}
                      </button>
                      <Link
                        href={`/admin/forms/${row.kind}`}
                        className="ul-btn ul-btn--sm ul-btn--outline"
                      >
                        <i className="bi bi-eye" /> View default
                      </Link>
                    </>
                  )}
                </div>
              </div>
            </div>
          );
  };

  const cards = (
    <>
      {error && <div className="alert alert-danger">{error}</div>}
      {!rows && !error && <p>Loading…</p>}
      <div className="row g-3">
        {rows?.map(renderRow)}
      </div>
    </>
  );

  if (embedded) return cards;

  return (
    <div className="ul-admin-card">
      <div className="ul-admin-header">
        <h1>Registration forms</h1>
        <Link href="/admin/events" className="ul-btn ul-btn--sm ul-btn--outline">
          <i className="bi bi-arrow-left" /> Events
        </Link>
      </div>

      <p className="ul-admin-note">
        Build the questions for this event like a Google Form — add, reword,
        reorder or remove questions and choices. Until you customise a form,
        this event uses the default from Admin → Forms.
      </p>

      {cards}
    </div>
  );
}
