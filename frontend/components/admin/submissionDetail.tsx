"use client";

import { useEffect, useState } from "react";
import { Modal } from "react-bootstrap";
import { admin, type FormSubmission } from "@/utils/api";
import { formatShortDate } from "@/utils/format";
import AnswerValue from "@/components/admin/answerValue";

/**
 * The whole of one response.
 *
 * Fetched fresh by id rather than reusing the list row: the list is paginated
 * and its rows carry answers only incidentally, and this view must never be the
 * one that quietly omits a field. Every answer is rendered from the submission
 * itself, with its own stored label, so a question added last week appears here
 * with no code change.
 */
export default function SubmissionDetail({
  submissionId,
  showStatus,
  onStatusChange,
  onClose,
}: {
  submissionId: number;
  showStatus: boolean;
  onStatusChange: (next: FormSubmission["status"]) => Promise<void>;
  onClose: () => void;
}) {
  const [row, setRow] = useState<FormSubmission | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    admin.submissions
      .show(submissionId)
      .then((res) => active && setRow(res.data))
      .catch(() => active && setError("Could not load this response."))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [submissionId]);

  const setStatus = async (next: FormSubmission["status"]) => {
    setBusy(true);
    try {
      await onStatusChange(next);
      setRow((prev) => (prev ? { ...prev, status: next } : prev));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal show onHide={onClose} centered size="lg" scrollable>
      <Modal.Body className="ul-admin-modal">
        <button
          type="button"
          className="ul-event-modal-close"
          aria-label="Close"
          onClick={onClose}
        >
          <i className="bi bi-x-lg" />
        </button>

        {loading && <p>Loading…</p>}
        {error && <div className="ul-admin-error">{error}</div>}

        {row && (
          <>
            <h3 className="ul-admin-modal-title">
              {row.full_name ?? "Response"}
            </h3>

            <div className="ul-sub-meta">
              {row.email && (
                <a href={`mailto:${row.email}`} className="ul-sub-chip">
                  <i className="bi bi-envelope" />
                  {row.email}
                </a>
              )}
              <span className="ul-sub-chip">
                <i className="bi bi-clock" />
                {formatShortDate(row.created_at)}
              </span>
              <span className="ul-sub-chip">
                <i className="bi bi-calendar-event" />
                {row.event?.title ?? "No specific event"}
              </span>
              {showStatus && (
                <span className={`ul-status ul-status--${row.status}`}>
                  {row.status}
                </span>
              )}
            </div>

            {/* Every answer, labelled as the respondent saw it. */}
            {row.answers && row.answers.length > 0 ? (
              <dl className="ul-sub-answers">
                {row.answers.map((a) => (
                  <div className="ul-sub-answer" key={a.field_slug}>
                    <dt>{a.field_label}</dt>
                    <dd
                      className={
                        a.field_type === "textarea" ? "is-long" : undefined
                      }
                    >
                      <AnswerValue answer={a} empty={<em>Left blank</em>} />
                    </dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="ul-admin-note">
                This response has no answers recorded.
              </p>
            )}

            {/* Questions that were skipped are not stored, so say so rather
                than letting a short list read as a complete one. */}
            <p className="ul-sub-foot">
              Only questions that were answered are listed. Anything left blank
              was skipped.
            </p>

            {showStatus && (
              <div className="ul-admin-panel-actions">
                {row.status !== "accepted" && (
                  <button
                    type="button"
                    className="ul-btn ul-btn--sm"
                    disabled={busy}
                    onClick={() => setStatus("accepted")}
                  >
                    <i className="bi bi-check-lg" />
                    Accept
                  </button>
                )}
                {row.status !== "declined" && (
                  <button
                    type="button"
                    className="ul-btn ul-btn--sm ul-btn--outline"
                    disabled={busy}
                    onClick={() => setStatus("declined")}
                  >
                    Decline
                  </button>
                )}
                {row.status !== "pending" && (
                  <button
                    type="button"
                    className="ul-btn ul-btn--sm ul-btn--outline"
                    disabled={busy}
                    onClick={() => setStatus("pending")}
                  >
                    Reset to pending
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </Modal.Body>
    </Modal>
  );
}
