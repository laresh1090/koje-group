"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  admin,
  ApiError,
  CAMPAIGN_AUDIENCE_LABELS,
  events as eventsApi,
  type Campaign,
  type CampaignRun,
  type EventItem,
} from "@/utils/api";
import { successAlert, successToast, errorAlert } from "@/utils/alert";
import { formatShortDateTime, toDateTimeLocalValue } from "@/utils/format";
import CampaignAutomation from "./campaignAutomation";
import CampaignPreviewModal from "./campaignPreviewModal";

export default function CampaignDetail({ id }: { id: number }) {
  const router = useRouter();
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [scheduleAt, setScheduleAt] = useState("");
  const [scheduling, setScheduling] = useState(false);
  const [runs, setRuns] = useState<CampaignRun[]>([]);
  const [eventOptions, setEventOptions] = useState<EventItem[]>([]);

  useEffect(() => {
    let active = true;
    admin.campaigns
      .show(id)
      .then((res) => {
        if (!active) return;
        setCampaign(res.data);
        setRuns(res.runs ?? []);
        setScheduleAt(toDateTimeLocalValue(res.data.scheduled_at));
      })
      .catch(() => active && setError("Failed to load campaign."))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [id]);

  // Event list for the trigger picker. A failure here only costs the dropdown,
  // so it degrades to "every published event" rather than blocking the page.
  useEffect(() => {
    let active = true;
    eventsApi
      .list()
      .then((res) => active && setEventOptions(res.data))
      .catch(() => active && setEventOptions([]));
    return () => {
      active = false;
    };
  }, []);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const res = await admin.campaigns.uploadRecipients(id, file);
      setCampaign(res.data);
      successToast(
        `Imported ${res.imported} recipient${res.imported === 1 ? "" : "s"}${
          res.skipped ? ` · skipped ${res.skipped}` : ""
        }`
      );
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? (err.firstError() ?? err.message)
          : "Upload failed.";
      errorAlert("Upload failed", msg);
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleSchedule = async () => {
    if (!campaign || !scheduleAt) return;
    setScheduling(true);
    try {
      // Send the local wall-clock value as-is; the API validates it is future.
      const res = await admin.campaigns.schedule(id, `${scheduleAt}:00`);
      setCampaign(res.data);
      setScheduleAt(toDateTimeLocalValue(res.data.scheduled_at));
      successToast("Send time saved.");
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? (err.firstError() ?? err.message)
          : "Could not schedule the campaign.";
      errorAlert("Could not schedule", msg);
    } finally {
      setScheduling(false);
    }
  };

  const handleUnschedule = async () => {
    if (!campaign) return;
    setScheduling(true);
    try {
      const res = await admin.campaigns.schedule(id, null);
      setCampaign(res.data);
      setScheduleAt("");
      successToast("Send time cleared — back to draft.");
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? (err.firstError() ?? err.message)
          : "Could not clear the send time.";
      errorAlert("Could not update", msg);
    } finally {
      setScheduling(false);
    }
  };

  const handleSend = async () => {
    if (!campaign) return;
    const scheduleWarning =
      campaign.status === "scheduled"
        ? " This cancels the scheduled send and goes out immediately."
        : "";
    if (
      !window.confirm(
        `Send "${campaign.subject}" to ${campaign.recipient_count} recipient${
          campaign.recipient_count === 1 ? "" : "s"
        }? This cannot be undone.${scheduleWarning}`
      )
    )
      return;
    setSending(true);
    try {
      const res = await admin.campaigns.send(id);
      setCampaign(res.data);
      await successAlert("Campaign queued! 🚀", res.message);
      router.push("/admin/campaigns");
      router.refresh();
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? (err.firstError() ?? err.message)
          : "Could not send the campaign.";
      errorAlert("Could not send", msg);
      setSending(false);
    }
  };

  if (loading) return <p>Loading campaign…</p>;
  if (error) return <p style={{ color: "var(--ttRed)" }}>{error}</p>;
  if (!campaign) return <p>Campaign not found.</p>;

  const isScheduled = campaign.status === "scheduled";
  // Draft and scheduled campaigns have not gone out yet, so both stay editable.
  const isEditable = campaign.status === "draft" || isScheduled;
  const canSend = isEditable && campaign.recipient_count > 0;

  const badgeClass =
    campaign.status === "sent"
      ? "ul-badge--published"
      : isScheduled
        ? "ul-badge--scheduled"
        : "ul-badge--draft";

  return (
    <div className="ul-admin-card">
      <div className="ul-admin-header">
        <h1>{campaign.subject}</h1>
        <span className={`ul-badge ${badgeClass}`}>{campaign.status}</span>
      </div>

      {isScheduled && campaign.scheduled_at && (
        <p className="ul-schedule-note">
          📅 Scheduled to send automatically on{" "}
          <strong>{formatShortDateTime(campaign.scheduled_at)}</strong>.
        </p>
      )}

      <div className="form-group">
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <label style={{ margin: 0 }}>Message</label>
          <button
            type="button"
            className="ul-btn ul-btn--sm ul-btn--outline"
            onClick={() => setShowPreview(true)}
          >
            Preview email
          </button>
        </div>
        <div
          className="koje-body-preview"
          style={{
            background: "var(--ul-gray3, #f4f4f4)",
            borderRadius: 10,
            padding: 16,
            fontSize: 14,
            marginTop: 8,
          }}
          dangerouslySetInnerHTML={{ __html: campaign.body }}
        />
      </div>

      <div className="form-group">
        <label>Audience</label>
        <p>
          {CAMPAIGN_AUDIENCE_LABELS[campaign.audience]}{" "}
          — <strong>{campaign.recipient_count}</strong> recipient
          {campaign.recipient_count === 1 ? "" : "s"}
          {campaign.status === "sent" && (
            <>
              {" · "}
              {campaign.sent_count} sent
              {campaign.failed_count ? `, ${campaign.failed_count} failed` : ""}
            </>
          )}
        </p>
      </div>

      {campaign.audience === "uploaded" && isEditable && (
        <div className="form-group">
          <label>Recipient list (.csv, .xlsx, .xls)</label>
          <div>
            <label className="ul-upload-btn">
              {uploading ? "Uploading…" : "Upload recipient file"}
              <input
                type="file"
                accept=".csv,.xlsx,.xls"
                hidden
                disabled={uploading}
                onChange={handleUpload}
              />
            </label>
          </div>
          <small style={{ color: "#999" }}>
            Include an <code>email</code> column (and optionally <code>name</code>
            ). Duplicates and invalid addresses are ignored.
          </small>
        </div>
      )}

      {isEditable && (
        <div className="form-group">
          <label htmlFor="campaign-schedule">Send automatically at</label>
          <div className="ul-schedule-row">
            <input
              id="campaign-schedule"
              type="datetime-local"
              className="form-control"
              value={scheduleAt}
              disabled={scheduling}
              onChange={(e) => setScheduleAt(e.target.value)}
            />
            <button
              type="button"
              className="ul-btn ul-btn--sm ul-btn--outline"
              disabled={!scheduleAt || scheduling || campaign.recipient_count < 1}
              onClick={handleSchedule}
              title={
                campaign.recipient_count < 1
                  ? "Add at least one recipient before scheduling."
                  : undefined
              }
            >
              {scheduling ? "Saving…" : isScheduled ? "Update time" : "Schedule"}
            </button>
            {isScheduled && (
              <button
                type="button"
                className="ul-btn ul-btn--sm ul-btn--outline"
                disabled={scheduling}
                onClick={handleUnschedule}
              >
                Cancel schedule
              </button>
            )}
          </div>
          <small style={{ color: "#999" }}>
            Leave unscheduled to send manually. A scheduled campaign goes out
            within a minute of the chosen time.
          </small>
        </div>
      )}

      {isEditable && (
        <CampaignAutomation
          campaign={campaign}
          events={eventOptions}
          onChange={setCampaign}
        />
      )}

      {runs.length > 0 && (
        <div className="form-group">
          <label>Send history</label>
          <div className="ul-admin-table-wrapper">
            <table className="ul-admin-table">
              <thead>
                <tr>
                  <th>When</th>
                  <th>Status</th>
                  <th>Recipients</th>
                  <th>Sent</th>
                  <th>Failed</th>
                </tr>
              </thead>
              <tbody>
                {runs.map((r) => (
                  <tr key={r.id}>
                    <td>{formatShortDateTime(r.sent_at ?? r.created_at)}</td>
                    <td>
                      <span
                        className={`ul-badge ${
                          r.status === "sent"
                            ? "ul-badge--published"
                            : "ul-badge--draft"
                        }`}
                      >
                        {r.status}
                      </span>
                    </td>
                    <td>{r.recipient_count}</td>
                    <td>{r.sent_count}</td>
                    <td>{r.failed_count || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="ul-admin-actions">
        {isEditable && (
          <button
            type="button"
            className="ul-btn"
            disabled={!canSend || sending}
            onClick={handleSend}
            title={
              canSend ? undefined : "Add at least one recipient before sending."
            }
          >
            {sending
              ? "Queuing…"
              : isScheduled
                ? `Send now to ${campaign.recipient_count} →`
                : `Send to ${campaign.recipient_count} →`}
          </button>
        )}
        <button
          type="button"
          className="ul-btn ul-btn--outline"
          onClick={() => router.push("/admin/campaigns")}
        >
          Back to campaigns
        </button>
      </div>

      {showPreview && (
        <CampaignPreviewModal
          subject={campaign.subject}
          body={campaign.body}
          onClose={() => setShowPreview(false)}
        />
      )}
    </div>
  );
}
