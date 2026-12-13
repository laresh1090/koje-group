"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ApiError,
  adminOriginals,
  imageUrl,
  type OriginalsGender,
  type OriginalsMeasurementField,
  type OriginalsVideo,
} from "@/utils/api";
import { ORIGINALS_BASE, genderLabel } from "@/data/originals";
import { errorAlert, successToast } from "@/utils/alert";
import Modal from "../modal";
import styles from "./originalsAdmin.module.css";

const GROUPS: OriginalsMeasurementField["group"][] = ["Upper body", "Lower body", "Lengths"];
const GENDERS = Object.keys(genderLabel) as OriginalsGender[];

type FieldForm = {
  label: string;
  group: OriginalsMeasurementField["group"];
  how_to: string;
  applies_to: OriginalsGender[];
  is_active: boolean;
};

const EMPTY_FIELD: FieldForm = { label: "", group: "Upper body", how_to: "", applies_to: [...GENDERS], is_active: true };

/** The guide video. YouTube link or an uploaded file. */
function VideoPanel() {
  const [video, setVideo] = useState<OriginalsVideo | null>(null);
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    adminOriginals.video
      .show()
      .then((res) => setVideo(res.video))
      .catch(() => setError("We could not load the video setting."));
  }, []);

  const run = async (action: () => Promise<{ video: OriginalsVideo | null }>, done: string) => {
    setBusy(true);
    setError(null);
    try {
      setVideo((await action()).video);
      setLink("");
      successToast(done);
    } catch (e) {
      setError(e instanceof ApiError ? (e.firstError() ?? e.message) : "That did not work.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="ul-admin-card ul-sform">
      <div className="ul-admin-header">
        <h1>Guide video</h1>
        <a href={`${ORIGINALS_BASE}/measurements`} target="_blank" rel="noopener" className="ul-btn ul-btn--sm ul-btn--outline">
          View guide page <i className="bi bi-box-arrow-up-right" aria-hidden="true" />
        </a>
      </div>
      <p className={styles.sectionHint}>Shown at the top of the How To Measure page.</p>

      <div className="row ul-bs-row">
        <div className="col-lg-6">
          {video?.kind === "youtube" && (
            <iframe
              className={styles.video}
              src={`https://www.youtube-nocookie.com/embed/${video.id}`}
              title="Guide video"
              allowFullScreen
            />
          )}
          {video?.kind === "file" && <video className={styles.video} src={imageUrl(video.src) ?? ""} controls preload="metadata" />}
          {!video && <p className={styles.muted}>No video yet. The page shows a placeholder until you add one.</p>}
          {video && (
            <button
              type="button"
              className="ul-btn ul-btn--sm ul-btn--outline mt-2"
              disabled={busy}
              onClick={() => window.confirm("Remove the guide video?") && run(() => adminOriginals.video.remove(), "Video removed")}
            >
              Remove video
            </button>
          )}
        </div>
        <div className="col-lg-6">
          <div className="form-group">
            <label htmlFor="yt-link">YouTube link</label>
            <input type="text" id="yt-link" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://www.youtube.com/watch?v=…" />
          </div>
          <button
            type="button"
            className="ul-btn ul-btn--sm"
            disabled={busy || !link.trim()}
            onClick={() => run(() => adminOriginals.video.setYoutube(link.trim()), "Video saved")}
          >
            Use this YouTube video
          </button>

          <div className="form-group mt-4">
            <label>Or upload a video file</label>
            <label className="ul-upload-btn">
              {busy ? "Working…" : "Choose MP4, WebM or MOV (up to 100 MB)"}
              <input
                type="file"
                accept="video/mp4,video/webm,video/quicktime"
                hidden
                disabled={busy}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (file) run(() => adminOriginals.video.upload(file), "Video uploaded");
                }}
              />
            </label>
          </div>
        </div>
      </div>
      {error && <p className="ul-admin-error">{error}</p>}
    </div>
  );
}

/** The measurements the order form asks for, and how each is explained. */
function FieldsPanel() {
  const [fields, setFields] = useState<OriginalsMeasurementField[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<OriginalsMeasurementField | "new" | null>(null);
  const [form, setForm] = useState<FieldForm>(EMPTY_FIELD);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setFields((await adminOriginals.measurementFields.list()).data);
    } catch {
      setError("We could not load the measurements.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(load, 0);
    return () => clearTimeout(id);
  }, [load]);

  const open = (f: OriginalsMeasurementField | "new") => {
    setEditing(f);
    setError(null);
    setForm(
      f === "new"
        ? { ...EMPTY_FIELD }
        : { label: f.label, group: f.group, how_to: f.how_to ?? "", applies_to: f.applies_to, is_active: f.is_active !== false }
    );
  };

  const payloadOf = (f: FieldForm) => ({
    label: f.label.trim(),
    group: f.group,
    how_to: f.how_to.trim() || null,
    applies_to: f.applies_to,
    is_active: f.is_active,
  });

  const save = async () => {
    if (!editing) return;
    setSaving(true);
    setError(null);
    try {
      if (editing === "new") await adminOriginals.measurementFields.create(payloadOf(form));
      else await adminOriginals.measurementFields.update(editing.id, payloadOf(form));
      successToast("Measurement saved");
      setEditing(null);
      load();
    } catch (e) {
      setError(e instanceof ApiError ? (e.firstError() ?? e.message) : "Could not save.");
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (f: OriginalsMeasurementField) => {
    try {
      await adminOriginals.measurementFields.update(f.id, {
        label: f.label,
        group: f.group,
        how_to: f.how_to,
        applies_to: f.applies_to,
        is_active: !(f.is_active !== false),
      });
      load();
    } catch {
      errorAlert("Could not update", "Please try again.");
    }
  };

  const move = async (index: number, delta: number) => {
    const next = [...fields];
    const [item] = next.splice(index, 1);
    next.splice(index + delta, 0, item);
    setFields(next);
    try {
      await adminOriginals.measurementFields.reorder(next.map((f) => f.id));
    } catch {
      errorAlert("Could not save the new order", "Please try again.");
      load();
    }
  };

  const remove = async (f: OriginalsMeasurementField) => {
    if (
      !window.confirm(
        `Delete "${f.label}"? Past orders keep their values but lose this label. Switching it off is usually better.`
      )
    )
      return;
    try {
      await adminOriginals.measurementFields.remove(f.id);
      successToast("Measurement deleted");
      load();
    } catch {
      errorAlert("Could not delete", "Please try again.");
    }
  };

  return (
    <div className="ul-admin-card">
      <div className="ul-admin-header">
        <h1>Measurements</h1>
        <button type="button" className="ul-btn ul-btn--sm" onClick={() => open("new")}>
          <i className="bi bi-plus-lg" aria-hidden="true" /> Add measurement
        </button>
      </div>
      <p className={styles.sectionHint}>
        What the order form asks for, in this order. Each one also appears on the How To Measure page with its
        explanation. Switched-off measurements are not asked for.
      </p>

      <div className="ul-admin-table-wrapper">
        <table className="ul-admin-table">
          <thead>
            <tr>
              <th style={{ width: 44 }} />
              <th>Measurement</th>
              <th>Group</th>
              <th>Asked for</th>
              <th>On</th>
              <th className="text-end">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={6}>Loading…</td>
              </tr>
            )}
            {fields.map((f, i) => (
              <tr key={f.id} style={f.is_active === false ? { opacity: 0.55 } : undefined}>
                <td>
                  <span className={styles.reorder}>
                    <button type="button" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}>
                      ▲
                    </button>
                    <button type="button" aria-label="Move down" disabled={i === fields.length - 1} onClick={() => move(i, 1)}>
                      ▼
                    </button>
                  </span>
                </td>
                <td>
                  <strong>{f.label}</strong>
                  {f.how_to && <div className={styles.muted}>{f.how_to}</div>}
                </td>
                <td>{f.group}</td>
                <td>
                  {f.applies_to.length === GENDERS.length
                    ? "Everyone"
                    : f.applies_to.map((g) => genderLabel[g]).join(", ")}
                </td>
                <td>
                  <div className="form-check form-switch m-0">
                    <input
                      className="form-check-input"
                      type="checkbox"
                      role="switch"
                      aria-label={`Ask for ${f.label}`}
                      checked={f.is_active !== false}
                      onChange={() => toggle(f)}
                    />
                  </div>
                </td>
                <td>
                  <div className="ul-admin-row-actions">
                    <button type="button" className="ul-btn ul-btn--sm ul-btn--outline" onClick={() => open(f)}>
                      Edit
                    </button>
                    <button type="button" className="ul-btn ul-btn--sm ul-btn--danger" onClick={() => remove(f)}>
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === "new" ? "Add a measurement" : "Edit measurement"}
        eyebrow="Measuring guide"
        dismissible={false}
        footer={
          <>
            <button type="button" className="ul-btn ul-btn--sm ul-btn--outline" onClick={() => setEditing(null)}>
              Cancel
            </button>
            <button type="button" className="ul-btn ul-btn--sm" disabled={saving || !form.label.trim() || !form.applies_to.length} onClick={save}>
              {saving ? "Saving…" : "Save"}
            </button>
          </>
        }
      >
        <div className="ul-sform">
          <div className="form-group">
            <label htmlFor="f-label">Name *</label>
            <input type="text" id="f-label" maxLength={120} value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} placeholder="e.g. Wrist" />
          </div>
          <div className="form-group">
            <label htmlFor="f-group">Group</label>
            <select id="f-group" value={form.group} onChange={(e) => setForm({ ...form, group: e.target.value as FieldForm["group"] })}>
              {GROUPS.map((g) => (
                <option key={g}>{g}</option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label htmlFor="f-how">How to measure it</label>
            <textarea id="f-how" rows={3} maxLength={1000} value={form.how_to} onChange={(e) => setForm({ ...form, how_to: e.target.value })} placeholder="e.g. Wrap the tape around the wrist bone, snug but not tight." />
          </div>
          <div className="form-group">
            <label>Ask for it on outfits for *</label>
            <div className={styles.switches}>
              {GENDERS.map((g) => (
                <label key={g} className={styles.check}>
                  <input
                    type="checkbox"
                    checked={form.applies_to.includes(g)}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        applies_to: e.target.checked ? [...form.applies_to, g] : form.applies_to.filter((x) => x !== g),
                      })
                    }
                  />
                  {genderLabel[g]}
                </label>
              ))}
            </div>
          </div>
          <label className={styles.check}>
            <input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />
            Ask for this measurement
          </label>
          {error && <p className="ul-admin-error mt-3">{error}</p>}
        </div>
      </Modal>
    </div>
  );
}

export default function GuideManager() {
  return (
    <>
      <VideoPanel />
      <FieldsPanel />
    </>
  );
}
