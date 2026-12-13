"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ApiError,
  admin,
  adminVendorKit,
  events as eventsApi,
  type AdminVendorResource,
  type EventItem,
  type MediaAsset,
  type VendorResourceKind,
} from "@/utils/api";
import RichEditor from "./richEditor";

/**
 * The vendor marketing kit and the prose a confirmed vendor reads.
 *
 * Files come from the existing media library rather than a second uploader —
 * the same logo serves five editions, and re-uploading it per market makes
 * "which logo is current" unanswerable.
 */

const KINDS: { value: VendorResourceKind; label: string }[] = [
  { value: "flyer", label: "Flyer" },
  { value: "story_template", label: "Instagram story template" },
  { value: "whatsapp", label: "WhatsApp image" },
  { value: "video", label: "Promo video" },
  { value: "logo", label: "Logo" },
  { value: "caption_pack", label: "Caption pack" },
  { value: "guide", label: "Guide" },
  { value: "other", label: "Other" },
];

export default function VendorKitEditor({ eventSlug }: { eventSlug: string }) {
  const [event, setEvent] = useState<EventItem | null>(null);
  const [resources, setResources] = useState<AdminVendorResource[]>([]);
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [draft, setDraft] = useState<{
    media_asset_id: string;
    kind: VendorResourceKind;
    title: string;
    description: string;
  }>({ media_asset_id: "", kind: "flyer", title: "", description: "" });

  const [guide, setGuide] = useState("");
  const [marketing, setMarketing] = useState("");
  const [agreement, setAgreement] = useState("");
  const [agreementVersion, setAgreementVersion] = useState("");

  const load = useCallback(async () => {
    try {
      const [e, r, m] = await Promise.all([
        eventsApi.show(eventSlug),
        adminVendorKit.list(eventSlug),
        admin.media.list(),
      ]);

      setEvent(e.data);
      setResources(r.data);
      setAssets(m.data);

      // Seeded here rather than in an effect watching `event`: the prose
      // arrives with the fetch, and reacting to it separately is the cascading
      // render React 19 warns about.
      setGuide(e.data.vendor_guide ?? "");
      setMarketing(e.data.vendor_marketing_copy ?? "");
      setAgreement(e.data.agreement_body ?? "");
      setAgreementVersion(e.data.agreement_version ?? "");

      setError(null);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "We could not load the kit."
      );
    } finally {
      setLoading(false);
    }
  }, [eventSlug]);

  // Deferred by a tick — React 19 flags a synchronous setState in an effect.
  useEffect(() => {
    const timer = setTimeout(load, 0);
    return () => clearTimeout(timer);
  }, [load]);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);

    try {
      await adminVendorKit.add(eventSlug, {
        media_asset_id: Number(draft.media_asset_id),
        kind: draft.kind,
        title: draft.title,
        description: draft.description || undefined,
      });
      setDraft({ media_asset_id: "", kind: "flyer", title: "", description: "" });
      setNotice("Added to the kit.");
      load();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? (err.firstError() ?? err.message)
          : "We could not add that."
      );
    } finally {
      setSaving(false);
    }
  };

  const remove = async (resource: AdminVendorResource) => {
    if (!window.confirm(`Remove "${resource.title}" from the kit?`)) return;

    try {
      await adminVendorKit.remove(resource.id);
      // The file stays in the media library and download history survives —
      // only the offer is withdrawn.
      setNotice("Removed from the kit. The file itself is untouched.");
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "That failed.");
    }
  };

  const saveGuide = async () => {
    setSaving(true);
    try {
      await adminVendorKit.guide(eventSlug, {
        vendor_guide: guide,
        vendor_marketing_copy: marketing,
        agreement_body: agreement,
        agreement_version: agreementVersion || null,
      });
      setNotice("Saved.");
    } catch (err) {
      setError(
        err instanceof ApiError ? (err.firstError() ?? err.message) : "That failed."
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <p>Loading…</p>;

  return (
    <>
      <h1 className="ul-admin-title">Vendor kit</h1>
      <p className="text-muted">
        {event?.title}. Everything here unlocks for a vendor once their
        participation fee is confirmed.
      </p>

      {error && <div className="alert alert-danger">{error}</div>}
      {notice && <div className="alert alert-success">{notice}</div>}

      <h2 className="ul-admin-subtitle">Marketing kit</h2>

      <div className="ul-admin-table-wrapper">
        <table className="ul-admin-table">
          <thead>
            <tr>
              <th>Title</th>
              <th>Kind</th>
              <th>Downloads</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {resources.length === 0 && (
              <tr>
                <td colSpan={4}>
                  Nothing in the kit yet. Vendors will see a note saying it is
                  not ready.
                </td>
              </tr>
            )}

            {resources.map((r) => (
              <tr key={r.id}>
                <td>
                  <strong>{r.title}</strong>
                  {r.description && (
                    <div className="text-muted small">{r.description}</div>
                  )}
                </td>
                <td>
                  {KINDS.find((k) => k.value === r.kind)?.label ?? r.kind}
                </td>
                <td>
                  {/* Which assets vendors actually use, and which nobody opens. */}
                  {r.downloads_count}
                </td>
                <td className="text-end">
                  {r.url && (
                    <a
                      href={r.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ul-btn ul-btn--sm ul-btn--outline me-2"
                    >
                      View
                    </a>
                  )}
                  <button
                    type="button"
                    className="ul-btn ul-btn--sm ul-btn--outline"
                    onClick={() => remove(r)}
                  >
                    Remove
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className="ul-admin-subtitle">Add a file</h2>

      <form className="row g-2 align-items-end mb-5" onSubmit={add}>
        <div className="col-md-4">
          <label className="form-label">File</label>
          <select
            className="form-select"
            required
            value={draft.media_asset_id}
            onChange={(e) =>
              setDraft({ ...draft, media_asset_id: e.target.value })
            }
          >
            <option value="">Choose from the media library…</option>
            {assets.map((a) => (
              <option key={a.id} value={a.id}>
                {a.original_name ?? a.path}
              </option>
            ))}
          </select>
        </div>

        <div className="col-md-2">
          <label className="form-label">Kind</label>
          <select
            className="form-select"
            value={draft.kind}
            onChange={(e) =>
              setDraft({ ...draft, kind: e.target.value as VendorResourceKind })
            }
          >
            {KINDS.map((k) => (
              <option key={k.value} value={k.value}>
                {k.label}
              </option>
            ))}
          </select>
        </div>

        <div className="col-md-3">
          <label className="form-label">Title</label>
          <input
            className="form-control"
            required
            placeholder="Official event flyer"
            value={draft.title}
            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
          />
        </div>

        <div className="col-md-2">
          <label className="form-label">Note</label>
          <input
            className="form-control"
            placeholder="Optional"
            value={draft.description}
            onChange={(e) => setDraft({ ...draft, description: e.target.value })}
          />
        </div>

        <div className="col-md-1">
          <button type="submit" className="ul-btn ul-btn--sm" disabled={saving}>
            Add
          </button>
        </div>
      </form>

      <p className="text-muted small">
        Upload new files from the{" "}
        <Link href="/admin/campaigns/new">media library</Link> first — the same
        file can serve several editions.
      </p>

      <h2 className="ul-admin-subtitle mt-5">Event guide</h2>
      <p className="text-muted">
        Venue, setup time, parking, loading, rules, who to call on the day.
      </p>
      <RichEditor value={guide} onChange={setGuide} />

      <h2 className="ul-admin-subtitle mt-4">Captions and hashtags</h2>
      <p className="text-muted">
        Copy vendors can paste straight into their own posts.
      </p>
      <RichEditor value={marketing} onChange={setMarketing} />

      <h2 className="ul-admin-subtitle mt-4">Vendor agreement</h2>
      <p className="text-muted">
        Bumping the version does <strong>not</strong> un-accept vendors who
        already agreed — they genuinely accepted the older text, and their
        application records which version.
      </p>

      <div className="mb-2" style={{ maxWidth: 200 }}>
        <label className="form-label">Version</label>
        <input
          className="form-control"
          placeholder="1"
          value={agreementVersion}
          onChange={(e) => setAgreementVersion(e.target.value)}
        />
      </div>

      <RichEditor value={agreement} onChange={setAgreement} />

      <button
        type="button"
        className="ul-btn mt-3"
        disabled={saving}
        onClick={saveGuide}
      >
        {saving ? "Saving…" : "Save guide, captions and agreement"}
      </button>
    </>
  );
}
