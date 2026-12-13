"use client";

import { useEffect, useState } from "react";
import {
  admin,
  ApiError,
  type EventScheduleTouch,
  type ScheduleTouchType,
} from "@/utils/api";
import { successToast, errorAlert } from "@/utils/alert";
import { TOUCH_META, toTimeInput } from "./scheduleShared";

export default function EventScheduleEditor({ slug }: { slug: string }) {
  const [rows, setRows] = useState<EventScheduleTouch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    admin.eventSchedule
      .get(slug)
      .then((res) => {
        if (!active) return;
        setRows(
          res.data.map((r) => ({ ...r, time_of_day: toTimeInput(r.time_of_day) }))
        );
      })
      .catch(() => active && setError("Failed to load event schedule."))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [slug]);

  const patch = (
    type: ScheduleTouchType,
    changes: Partial<EventScheduleTouch>
  ) =>
    setRows((prev) =>
      prev.map((r) => (r.type === type ? { ...r, ...changes } : r))
    );

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      const overrides = rows.map((r) =>
        r.is_override
          ? {
              type: r.type,
              use_override: true as const,
              enabled: r.enabled,
              offset_days: r.offset_days,
              offset_direction: r.offset_direction,
              time_of_day: r.time_of_day,
            }
          : { type: r.type, use_override: false as const }
      );
      const res = await admin.eventSchedule.update(slug, overrides);
      setRows(
        res.data.map((r) => ({ ...r, time_of_day: toTimeInput(r.time_of_day) }))
      );
      successToast("Event schedule saved");
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? (err.firstError() ?? err.message)
          : "Could not save event schedule.";
      setError(msg);
      errorAlert("Could not save", msg);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <p>Loading schedule…</p>;
  if (error && rows.length === 0)
    return <p style={{ color: "var(--ttRed)" }}>{error}</p>;

  return (
    <div className="ul-admin-card" style={{ marginTop: 24 }}>
      <div className="ul-admin-header">
        <h1 style={{ fontSize: "1.2rem" }}>Follow-up Schedule</h1>
        <button
          type="button"
          className="ul-btn ul-btn--sm"
          onClick={handleSave}
          disabled={saving}
        >
          {saving ? "Saving…" : "Save schedule"}
        </button>
      </div>

      <p style={{ color: "#777", marginTop: -8, marginBottom: 20 }}>
        Each email uses the global default unless you switch on a custom timing
        for this event.
      </p>

      <div className="ul-admin-table-wrapper">
        <table className="ul-admin-table">
          <thead>
            <tr>
              <th>Email</th>
              <th>Timing</th>
              <th>On/Off</th>
              <th>Days</th>
              <th>When</th>
              <th>At</th>
              <th>Fires</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const meta = TOUCH_META[r.type];
              const custom = r.is_override;
              const dayZero = r.offset_days === 0;
              return (
                <tr key={r.type}>
                  <td>
                    <strong>{meta.label}</strong>
                  </td>
                  <td>
                    <select
                      value={custom ? "custom" : "default"}
                      onChange={(e) =>
                        patch(r.type, {
                          is_override: e.target.value === "custom",
                        })
                      }
                    >
                      <option value="default">Use default</option>
                      <option value="custom">Custom</option>
                    </select>
                  </td>
                  <td>
                    <label className="ul-switch-label">
                      <input
                        type="checkbox"
                        checked={r.enabled}
                        disabled={!custom}
                        onChange={(e) =>
                          patch(r.type, { enabled: e.target.checked })
                        }
                      />{" "}
                      {r.enabled ? "On" : "Off"}
                    </label>
                  </td>
                  <td>
                    <input
                      type="number"
                      min={0}
                      max={365}
                      value={r.offset_days}
                      disabled={!custom || !r.enabled}
                      style={{ width: 64 }}
                      onChange={(e) =>
                        patch(r.type, {
                          offset_days: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                    />
                  </td>
                  <td>
                    {dayZero ? (
                      <span style={{ color: "#999" }}>on the day</span>
                    ) : (
                      <select
                        value={r.offset_direction}
                        disabled={!custom || !r.enabled}
                        onChange={(e) =>
                          patch(r.type, {
                            offset_direction: e.target.value as
                              | "before"
                              | "after",
                          })
                        }
                      >
                        <option value="before">before</option>
                        <option value="after">after</option>
                      </select>
                    )}
                  </td>
                  <td>
                    <input
                      type="time"
                      value={r.time_of_day}
                      disabled={!custom || !r.enabled}
                      onChange={(e) =>
                        patch(r.type, { time_of_day: e.target.value })
                      }
                    />
                  </td>
                  <td>
                    <small style={{ color: r.enabled ? "#666" : "#bbb" }}>
                      {r.enabled
                        ? r.fires_at
                          ? new Date(r.fires_at).toLocaleString(undefined, {
                              month: "short",
                              day: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })
                          : "—"
                        : "disabled"}
                    </small>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {error && <p style={{ color: "var(--ttRed)" }}>{error}</p>}
    </div>
  );
}
