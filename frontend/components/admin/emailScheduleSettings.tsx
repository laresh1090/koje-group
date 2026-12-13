"use client";

import { useEffect, useState } from "react";
import {
  admin,
  ApiError,
  type EmailScheduleSetting,
  type ScheduleTouchType,
} from "@/utils/api";
import { successToast, errorAlert } from "@/utils/alert";
import { TOUCH_META, toTimeInput } from "./scheduleShared";

export default function EmailScheduleSettings() {
  const [rows, setRows] = useState<EmailScheduleSetting[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    admin.emailSchedule
      .get()
      .then((res) => {
        if (!active) return;
        setRows(
          res.data.map((r) => ({ ...r, time_of_day: toTimeInput(r.time_of_day) }))
        );
      })
      .catch(() => active && setError("Failed to load schedule settings."))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const patch = (
    type: ScheduleTouchType,
    changes: Partial<EmailScheduleSetting>
  ) =>
    setRows((prev) =>
      prev.map((r) => (r.type === type ? { ...r, ...changes } : r))
    );

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      const res = await admin.emailSchedule.update(rows);
      setRows(
        res.data.map((r) => ({ ...r, time_of_day: toTimeInput(r.time_of_day) }))
      );
      successToast("Schedule saved");
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? (err.firstError() ?? err.message)
          : "Could not save settings.";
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
    <div className="ul-admin-card">
      <div className="ul-admin-header">
        <h1>Follow-up Schedule</h1>
        <button
          type="button"
          className="ul-btn ul-btn--sm"
          onClick={handleSave}
          disabled={saving}
        >
          {saving ? "Saving…" : "Save changes"}
        </button>
      </div>

      <p style={{ color: "#777", marginTop: -8, marginBottom: 20 }}>
        These are the default timings for every event&apos;s automated follow-up
        emails. You can override them for a specific event on its edit screen.
      </p>

      <div className="ul-admin-table-wrapper">
        <table className="ul-admin-table">
          <thead>
            <tr>
              <th>Email</th>
              <th>Send</th>
              <th>Days</th>
              <th>When</th>
              <th>At</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const meta = TOUCH_META[r.type];
              const dayZero = r.offset_days === 0;
              return (
                <tr key={r.type} style={{ opacity: r.enabled ? 1 : 0.5 }}>
                  <td>
                    <strong>{meta.label}</strong>
                    <br />
                    <small style={{ color: "#999" }}>{meta.hint}</small>
                  </td>
                  <td>
                    <label className="ul-switch-label">
                      <input
                        type="checkbox"
                        checked={r.enabled}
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
                      disabled={!r.enabled}
                      style={{ width: 70 }}
                      onChange={(e) =>
                        patch(r.type, {
                          offset_days: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                    />
                  </td>
                  <td>
                    {dayZero ? (
                      <span style={{ color: "#999" }}>
                        on the day ({r.offset_direction === "after" ? "ends" : "starts"})
                      </span>
                    ) : (
                      <select
                        value={r.offset_direction}
                        disabled={!r.enabled}
                        onChange={(e) =>
                          patch(r.type, {
                            offset_direction: e.target.value as
                              | "before"
                              | "after",
                          })
                        }
                      >
                        <option value="before">before event</option>
                        <option value="after">after event</option>
                      </select>
                    )}
                  </td>
                  <td>
                    <input
                      type="time"
                      value={r.time_of_day}
                      disabled={!r.enabled}
                      onChange={(e) =>
                        patch(r.type, { time_of_day: e.target.value })
                      }
                    />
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
