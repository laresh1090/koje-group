"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { admin, ApiError, type CampaignAudience } from "@/utils/api";
import { errorAlert, successToast } from "@/utils/alert";
import RichEditor from "./richEditor";
import CampaignPreviewModal from "./campaignPreviewModal";

/**
 * Starting point for a new campaign, so the admin edits rather than writes from
 * scratch. Square-bracket placeholders are deliberately obvious — they read as
 * unfinished if anyone forgets to replace them.
 *
 * The greeting and sign-off are omitted: emails/campaign/broadcast.blade.php
 * already adds "Hi {name}," above this body and the Koje sign-off below it.
 * Repeating them here would render each twice.
 */
const DEFAULT_BODY = `<p>[One sentence on what this update is about.]</p>
<p>[The main message — what is happening, what changed, or what you are inviting people to. Keep it to a short paragraph or two.]</p>
<p><strong>What this means for you</strong></p>
<ul>
  <li>[First point]</li>
  <li>[Second point]</li>
  <li>[Third point]</li>
</ul>
<p>[Closing line — when it happens, what to do next, or where to find more.]</p>`;

/** What each audience means, shown under the selector. */
const AUDIENCE_HINTS: Record<CampaignAudience, string> = {
  newsletter:
    "A snapshot of current active subscribers is taken when you create the campaign.",
  past_volunteers:
    "Everyone who has ever applied to volunteer, for any event. Declined applicants and people who unsubscribed are left out.",
  past_donors:
    "Everyone who has ever given to any event, including pledges. People who unsubscribed are left out.",
  uploaded: "You'll upload the recipient file on the next screen.",
};

export default function CampaignForm() {
  const router = useRouter();
  const [form, setForm] = useState<{
    subject: string;
    body: string;
    audience: CampaignAudience;
    /** "YYYY-MM-DDTHH:MM" from the datetime-local input; "" means send manually. */
    scheduledAt: string;
  }>({
    subject: "",
    body: DEFAULT_BODY,
    audience: "newsletter",
    scheduledAt: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  /**
   * Every audience except "uploaded" is resolved server-side when the campaign
   * is created, so it already has recipients and can be scheduled here. An
   * uploaded list has none until the file is imported on the detail page.
   */
  const hasRecipientsAtCreation = form.audience !== "uploaded";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!form.subject.trim() || !form.body.trim()) {
      setError("Subject and message are both required.");
      return;
    }

    setSaving(true);
    try {
      const scheduledAt =
        hasRecipientsAtCreation && form.scheduledAt
          ? `${form.scheduledAt}:00`
          : null;

      const res = await admin.campaigns.create({
        subject: form.subject.trim(),
        body: form.body,
        audience: form.audience,
        scheduled_at: scheduledAt,
      });
      successToast("Campaign created");
      // Continue on the detail page: review recipients, upload a list, then send.
      router.push(`/admin/campaigns/${res.data.id}`);
      router.refresh();
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? (err.firstError() ?? err.message)
          : "Could not create the campaign.";
      setError(msg);
      errorAlert("Something went wrong", msg);
      setSaving(false);
    }
  };

  return (
    <form className="ul-admin-form" onSubmit={handleSubmit}>
      <div className="form-group">
        <label htmlFor="subject">Subject line</label>
        <input
          id="subject"
          type="text"
          value={form.subject}
          onChange={(e) => set("subject", e.target.value)}
          placeholder="e.g. Big news from Koje Group"
          maxLength={255}
        />
      </div>

      <div className="form-group">
        <label htmlFor="audience">Audience</label>
        <select
          id="audience"
          value={form.audience}
          onChange={(e) => set("audience", e.target.value as CampaignAudience)}
        >
          <option value="newsletter">All newsletter subscribers</option>
          <option value="past_volunteers">
            Everyone who has ever volunteered
          </option>
          <option value="past_donors">Everyone who has ever donated</option>
          <option value="uploaded">Upload a list (CSV / Excel)</option>
        </select>
        <small style={{ color: "#999" }}>
          {AUDIENCE_HINTS[form.audience]}
        </small>
      </div>

      {hasRecipientsAtCreation && (
        <div className="form-group">
          <label htmlFor="scheduledAt">Send automatically at (optional)</label>
          <input
            id="scheduledAt"
            type="datetime-local"
            className="form-control"
            value={form.scheduledAt}
            onChange={(e) => set("scheduledAt", e.target.value)}
          />
          <small style={{ color: "#999" }}>
            Leave blank to review the draft and send it yourself.
          </small>
        </div>
      )}

      <div className="form-group">
        <label>Message</label>
        <RichEditor value={form.body} onChange={(html) => set("body", html)} />
        <small style={{ color: "#999" }}>
          Use the toolbar to format, add links and insert images. Your message is
          wrapped in the branded Koje email template automatically — use Preview
          to see the finished email.
        </small>
      </div>

      {error && <p style={{ color: "var(--ttRed)" }}>{error}</p>}

      <div className="ul-admin-actions">
        <button type="submit" className="ul-btn" disabled={saving}>
          {saving
            ? "Creating…"
            : hasRecipientsAtCreation && form.scheduledAt
              ? "Schedule campaign →"
              : "Create draft →"}
        </button>
        <button
          type="button"
          className="ul-btn ul-btn--outline"
          onClick={() => setShowPreview(true)}
          disabled={!form.subject.trim() && !form.body.trim()}
        >
          Preview
        </button>
        <button
          type="button"
          className="ul-btn ul-btn--outline"
          onClick={() => router.push("/admin/campaigns")}
        >
          Cancel
        </button>
      </div>

      {showPreview && (
        <CampaignPreviewModal
          subject={form.subject}
          body={form.body}
          onClose={() => setShowPreview(false)}
        />
      )}
    </form>
  );
}
