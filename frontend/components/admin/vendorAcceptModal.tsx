"use client";

import { useState } from "react";
import {
  ApiError,
  adminVendors,
  type VendorApplication,
  type VendorStallType,
} from "@/utils/api";
import { formatFee } from "@/utils/vendorStatus";

/**
 * Accepting one or more applications into a stall tier.
 *
 * Two things make this worth a modal rather than a one-click action:
 *
 * 1. The tier decides the fee, and the fee is SNAPSHOTTED at this moment. The
 *    admin should see what they are about to quote.
 * 2. Remaining capacity is shown per tier. Without it an admin accepting in
 *    bulk overfills a tier and finds out one failure at a time.
 */
export default function VendorAcceptModal({
  applications,
  stallTypes,
  onClose,
  onDone,
}: {
  applications: VendorApplication[];
  stallTypes: VendorStallType[];
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const [stallTypeId, setStallTypeId] = useState<number | null>(
    stallTypes.find((t) => t.has_room)?.id ?? null
  );
  const [override, setOverride] = useState("");
  const [feeNote, setFeeNote] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const many = applications.length > 1;
  const tier = stallTypes.find((t) => t.id === stallTypeId) ?? null;

  const accept = async () => {
    if (!stallTypeId) {
      setError("Choose a stall type — it sets the fee.");
      return;
    }

    // A discount without a stated reason is unauditable, and the backend
    // rejects it anyway; saying so here saves a round trip.
    if (override && !feeNote.trim()) {
      setError("Say why the fee is being changed.");
      return;
    }

    setSaving(true);
    setError(null);

    try {
      if (many) {
        // An override is a per-vendor negotiation, so bulk deliberately does not
        // carry one — applying one discount to forty vendors at once is almost
        // never what someone means.
        const res = await adminVendors.applications.bulkTransition({
          ids: applications.map((a) => a.id),
          to: "accepted",
          stall_type_id: stallTypeId,
          note: note || undefined,
        });

        onDone(
          res.failed.length === 0
            ? `${res.succeeded.length} accepted.`
            : `${res.succeeded.length} accepted, ${res.failed.length} could not be: ${res.failed
                .map((f) => f.message)
                .filter((m, i, a) => a.indexOf(m) === i)
                .join("; ")}`
        );
      } else {
        await adminVendors.applications.transition(applications[0].id, {
          to: "accepted",
          stall_type_id: stallTypeId,
          fee_override_amount: override ? Number(override) : undefined,
          fee_note: override ? feeNote : undefined,
          note: note || undefined,
        });

        onDone("Application accepted. The vendor has been emailed.");
      }
    } catch (e) {
      setError(e instanceof ApiError ? (e.firstError() ?? e.message) : "That failed.");
      setSaving(false);
    }
  };

  return (
    <div
      className="modal d-block"
      style={{ background: "rgba(0,0,0,.5)" }}
      role="dialog"
    >
      <div className="modal-dialog modal-dialog-centered">
        <div className="modal-content">
          <div className="modal-header">
            <h5 className="modal-title">
              {many
                ? `Accept ${applications.length} applications`
                : `Accept ${applications[0]?.profile?.business_name ?? "application"}`}
            </h5>
            <button
              type="button"
              className="btn-close"
              onClick={onClose}
              aria-label="Close"
            />
          </div>

          <div className="modal-body">
            {error && <div className="alert alert-danger">{error}</div>}

            {stallTypes.length === 0 ? (
              <p className="mb-0">
                This event has no stall types yet. Add at least one before
                accepting vendors — the tier is what sets the fee.
              </p>
            ) : (
              <>
                <div className="mb-3">
                  <label className="form-label">Stall type</label>
                  <select
                    className="form-select"
                    value={stallTypeId ?? ""}
                    onChange={(e) => setStallTypeId(Number(e.target.value))}
                  >
                    <option value="">Choose a stall type…</option>
                    {stallTypes.map((t) => (
                      <option key={t.id} value={t.id} disabled={!t.has_room}>
                        {t.name} — {formatFee(t.amount, t.currency)}
                        {t.remaining !== null && t.remaining !== undefined
                          ? ` (${t.remaining} left)`
                          : ""}
                        {t.has_room ? "" : " — full"}
                      </option>
                    ))}
                  </select>

                  {/* Overfilling in bulk is the failure this modal exists to
                      prevent, so the arithmetic is spelled out. */}
                  {tier &&
                    many &&
                    tier.remaining !== null &&
                    tier.remaining !== undefined &&
                    applications.length > tier.remaining && (
                      <div className="alert alert-warning mt-2 mb-0">
                        Only {tier.remaining} slot(s) left in {tier.name}, but{" "}
                        {applications.length} are selected. The extra ones will
                        be reported as failures.
                      </div>
                    )}
                </div>

                {tier && (
                  <p className="mb-3">
                    Fee quoted:{" "}
                    <strong>{formatFee(tier.amount, tier.currency)}</strong>.
                    This is recorded on the application and does not change if
                    the tier price is edited later.
                  </p>
                )}

                {!many && (
                  <>
                    <div className="mb-3">
                      <label className="form-label">
                        Override the fee (optional)
                      </label>
                      <input
                        type="number"
                        min={0}
                        className="form-control"
                        placeholder="Leave blank to charge the tier price"
                        value={override}
                        onChange={(e) => setOverride(e.target.value)}
                      />
                    </div>

                    {override && (
                      <div className="mb-3">
                        <label className="form-label">
                          Why is the fee different?
                        </label>
                        <input
                          type="text"
                          className="form-control"
                          placeholder="Returning vendor discount, sponsor guest…"
                          value={feeNote}
                          onChange={(e) => setFeeNote(e.target.value)}
                        />
                      </div>
                    )}
                  </>
                )}

                <div className="mb-0">
                  <label className="form-label">
                    Internal note (optional, not sent to the vendor)
                  </label>
                  <textarea
                    className="form-control"
                    rows={2}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                  />
                </div>
              </>
            )}
          </div>

          <div className="modal-footer">
            <button
              type="button"
              className="ul-btn ul-btn--outline ul-btn--sm"
              onClick={onClose}
            >
              Cancel
            </button>
            <button
              type="button"
              className="ul-btn ul-btn--sm"
              disabled={saving || stallTypes.length === 0}
              onClick={accept}
            >
              {saving ? "Accepting…" : "Accept and email"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
