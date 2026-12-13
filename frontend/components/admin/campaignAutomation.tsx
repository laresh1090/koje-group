"use client";

import { useState } from "react";
import {
  admin,
  ApiError,
  type Campaign,
  type CampaignTrigger,
  type EventItem,
  type Recurrence,
  type TriggerType,
} from "@/utils/api";
import { successToast, errorAlert } from "@/utils/alert";
import { formatShortDateTime, toDateTimeLocalValue } from "@/utils/format";

const WEEKDAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

/** Trim "HH:MM:SS" to the "HH:MM" a time input expects. */
function toTimeValue(time: string | null): string {
  return (time ?? "09:00:00").slice(0, 5);
}

function describeTrigger(trigger: CampaignTrigger): string {
  const time = toTimeValue(trigger.time_of_day);

  if (trigger.type === "newsletter_signup") {
    return trigger.offset_days === 0
      ? `New subscribers, same day at ${time}`
      : `Subscribers ${trigger.offset_days} day${
          trigger.offset_days === 1 ? "" : "s"
        } after signing up, at ${time}`;
  }

  const scope = trigger.event?.title ?? "every published event";
  const when =
    trigger.offset_days === 0
      ? "on the day"
      : `${trigger.offset_days} day${
          trigger.offset_days === 1 ? "" : "s"
        } ${trigger.offset_direction}`;

  return `Registrants of ${scope}, ${when} at ${time}`;
}

export default function CampaignAutomation({
  campaign,
  events,
  onChange,
}: {
  campaign: Campaign;
  events: EventItem[];
  onChange: (campaign: Campaign) => void;
}) {
  const [recurrence, setRecurrence] = useState<Recurrence>(campaign.recurrence);
  const [time, setTime] = useState(toTimeValue(campaign.recurrence_time));
  const [weekday, setWeekday] = useState(campaign.recurrence_weekday ?? 1);
  const [dayOfMonth, setDayOfMonth] = useState(
    campaign.recurrence_day_of_month ?? 1
  );
  const [endsAt, setEndsAt] = useState(
    toDateTimeLocalValue(campaign.recurrence_ends_at)
  );
  const [maxRuns, setMaxRuns] = useState(
    campaign.max_runs ? String(campaign.max_runs) : ""
  );
  const [saving, setSaving] = useState(false);

  const [triggers, setTriggers] = useState<CampaignTrigger[]>(
    campaign.triggers ?? []
  );
  const [triggerType, setTriggerType] =
    useState<TriggerType>("event_registration");
  const [triggerEventId, setTriggerEventId] = useState<string>("");
  const [triggerOffset, setTriggerOffset] = useState(1);
  const [triggerDirection, setTriggerDirection] = useState<"before" | "after">(
    "before"
  );
  const [triggerTime, setTriggerTime] = useState("09:00");
  const [addingTrigger, setAddingTrigger] = useState(false);

  const noRecipients = campaign.recipient_count < 1;

  const handleSaveRecurrence = async () => {
    setSaving(true);
    try {
      const res = await admin.campaigns.setRecurrence(campaign.id, {
        recurrence,
        recurrence_time: `${time}:00`,
        recurrence_weekday: recurrence === "weekly" ? weekday : null,
        recurrence_day_of_month: recurrence === "monthly" ? dayOfMonth : null,
        recurrence_ends_at: endsAt ? `${endsAt}:00` : null,
        max_runs: maxRuns ? Number(maxRuns) : null,
      });
      onChange(res.data);
      successToast(
        recurrence === "none" ? "Recurrence cleared." : res.recurrence_summary
      );
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? (err.firstError() ?? err.message)
          : "Could not save the schedule.";
      errorAlert("Could not save", msg);
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePause = async () => {
    setSaving(true);
    try {
      const res = await admin.campaigns.setPaused(
        campaign.id,
        !campaign.is_paused
      );
      onChange(res.data);
      successToast(res.data.is_paused ? "Campaign paused." : "Campaign resumed.");
    } catch {
      errorAlert("Could not update", "Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleAddTrigger = async () => {
    setAddingTrigger(true);
    try {
      const res = await admin.campaigns.triggers.create(campaign.id, {
        type: triggerType,
        event_id:
          triggerType === "event_registration" && triggerEventId
            ? Number(triggerEventId)
            : null,
        offset_days: triggerOffset,
        offset_direction:
          triggerType === "newsletter_signup" ? "after" : triggerDirection,
        time_of_day: `${triggerTime}:00`,
      });
      setTriggers((prev) => [...prev, res.data]);
      successToast("Trigger added.");
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? (err.firstError() ?? err.message)
          : "Could not add the trigger.";
      errorAlert("Could not add trigger", msg);
    } finally {
      setAddingTrigger(false);
    }
  };

  const handleRemoveTrigger = async (id: number) => {
    try {
      await admin.campaigns.triggers.remove(campaign.id, id);
      setTriggers((prev) => prev.filter((t) => t.id !== id));
      successToast("Trigger removed");
    } catch {
      errorAlert("Could not remove", "Please try again.");
    }
  };

  return (
    <>
      <div className="form-group">
        <label htmlFor="recurrence">Repeat</label>
        <div className="ul-schedule-row">
          <select
            id="recurrence"
            value={recurrence}
            disabled={saving}
            onChange={(e) => setRecurrence(e.target.value as Recurrence)}
          >
            <option value="none">Don&apos;t repeat</option>
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
          </select>

          {recurrence !== "none" && (
            <>
              {recurrence === "weekly" && (
                <select
                  aria-label="Day of week"
                  value={weekday}
                  disabled={saving}
                  onChange={(e) => setWeekday(Number(e.target.value))}
                >
                  {WEEKDAYS.map((d, i) => (
                    <option key={d} value={i}>
                      {d}
                    </option>
                  ))}
                </select>
              )}

              {recurrence === "monthly" && (
                <select
                  aria-label="Day of month"
                  value={dayOfMonth}
                  disabled={saving}
                  onChange={(e) => setDayOfMonth(Number(e.target.value))}
                >
                  {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => (
                    <option key={d} value={d}>
                      Day {d}
                    </option>
                  ))}
                </select>
              )}

              <input
                type="time"
                aria-label="Time of day"
                className="form-control"
                value={time}
                disabled={saving}
                onChange={(e) => setTime(e.target.value)}
              />
            </>
          )}

          <button
            type="button"
            className="ul-btn ul-btn--sm ul-btn--outline"
            disabled={saving || (recurrence !== "none" && noRecipients)}
            onClick={handleSaveRecurrence}
            title={
              recurrence !== "none" && noRecipients
                ? "Add at least one recipient first."
                : undefined
            }
          >
            {saving ? "Saving…" : "Save"}
          </button>
        </div>

        {recurrence !== "none" && (
          <div className="ul-schedule-row" style={{ marginTop: 8 }}>
            <label
              htmlFor="recurrence-ends"
              style={{ margin: 0, fontSize: "0.85rem" }}
            >
              Until
            </label>
            <input
              id="recurrence-ends"
              type="datetime-local"
              className="form-control"
              value={endsAt}
              disabled={saving}
              onChange={(e) => setEndsAt(e.target.value)}
            />
            <label
              htmlFor="max-runs"
              style={{ margin: 0, fontSize: "0.85rem" }}
            >
              or after
            </label>
            <input
              id="max-runs"
              type="number"
              min={1}
              placeholder="∞"
              className="form-control"
              style={{ maxWidth: 100 }}
              value={maxRuns}
              disabled={saving}
              onChange={(e) => setMaxRuns(e.target.value)}
            />
            <span style={{ fontSize: "0.85rem", color: "#999" }}>sends</span>
          </div>
        )}

        <small style={{ color: "#999" }}>
          {campaign.recurrence === "none"
            ? "A repeating campaign re-sends on a cadence. Newsletter, past-volunteer and past-donor audiences are refreshed each cycle, so people who joined since the last send are included."
            : `Sent ${campaign.runs_count} time${
                campaign.runs_count === 1 ? "" : "s"
              } so far.`}
        </small>
      </div>

      {campaign.recurrence !== "none" && (
        <div className="form-group">
          <div className="ul-schedule-row">
            <button
              type="button"
              className="ul-btn ul-btn--sm ul-btn--outline"
              disabled={saving}
              onClick={handleTogglePause}
            >
              {campaign.is_paused ? "▶ Resume" : "⏸ Pause"}
            </button>
            {campaign.is_paused && (
              <span className="ul-badge ul-badge--draft">paused</span>
            )}
            {!campaign.is_paused && campaign.scheduled_at && (
              <span style={{ fontSize: "0.85rem", color: "#666" }}>
                Next send {formatShortDateTime(campaign.scheduled_at)}
              </span>
            )}
          </div>
        </div>
      )}

      <div className="form-group">
        <label>Triggers</label>

        {triggers.length === 0 ? (
          <p style={{ fontSize: "0.9rem", color: "#999", margin: "4px 0 8px" }}>
            No triggers. Add one to send this campaign automatically when people
            register for an event or join the newsletter.
          </p>
        ) : (
          <ul className="ul-trigger-list">
            {triggers.map((t) => (
              <li key={t.id}>
                <span>{describeTrigger(t)}</span>
                <button
                  type="button"
                  className="ul-btn ul-btn--sm ul-btn--danger"
                  onClick={() => handleRemoveTrigger(t.id)}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="ul-schedule-row" style={{ marginTop: 8 }}>
          <select
            aria-label="Trigger type"
            value={triggerType}
            onChange={(e) => setTriggerType(e.target.value as TriggerType)}
          >
            <option value="event_registration">Event registrants</option>
            <option value="newsletter_signup">Newsletter sign-ups</option>
          </select>

          {triggerType === "event_registration" && (
            <>
              <select
                aria-label="Event"
                value={triggerEventId}
                onChange={(e) => setTriggerEventId(e.target.value)}
              >
                <option value="">Every published event</option>
                {events.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.title}
                  </option>
                ))}
              </select>
              <select
                aria-label="Direction"
                value={triggerDirection}
                onChange={(e) =>
                  setTriggerDirection(e.target.value as "before" | "after")
                }
              >
                <option value="before">before</option>
                <option value="after">after</option>
              </select>
            </>
          )}

          <input
            type="number"
            aria-label="Offset in days"
            min={0}
            max={365}
            className="form-control"
            style={{ maxWidth: 90 }}
            value={triggerOffset}
            onChange={(e) => setTriggerOffset(Number(e.target.value))}
          />
          <span style={{ fontSize: "0.85rem", color: "#999" }}>days, at</span>
          <input
            type="time"
            aria-label="Trigger time of day"
            className="form-control"
            value={triggerTime}
            onChange={(e) => setTriggerTime(e.target.value)}
          />

          <button
            type="button"
            className="ul-btn ul-btn--sm ul-btn--outline"
            disabled={addingTrigger}
            onClick={handleAddTrigger}
          >
            {addingTrigger ? "Adding…" : "+ Add trigger"}
          </button>
        </div>
      </div>
    </>
  );
}
