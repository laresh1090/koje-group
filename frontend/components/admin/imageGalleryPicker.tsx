"use client";

import { useEffect, useState } from "react";
import { admin, ApiError, type MediaAsset } from "@/utils/api";
import { errorAlert, successToast } from "@/utils/alert";

/**
 * Modal image library: upload a new image or pick an existing one. Calls
 * onPick with the asset's ABSOLUTE url (required for email images).
 */
export default function ImageGalleryPicker({
  onPick,
  onClose,
}: {
  onPick: (absoluteUrl: string, alt: string) => void;
  onClose: () => void;
}) {
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    let active = true;
    admin.media
      .list()
      .then((res) => active && setAssets(res.data))
      .catch(() => {})
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const asset = await admin.media.upload(file);
      setAssets((prev) => [asset, ...prev]);
      successToast("Image uploaded");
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

  const handleDelete = async (asset: MediaAsset, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!window.confirm("Delete this image from the library?")) return;
    try {
      await admin.media.remove(asset.id);
      setAssets((prev) => prev.filter((a) => a.id !== asset.id));
      successToast("Image deleted");
    } catch {
      errorAlert("Could not delete the image", "Please try again.");
    }
  };

  return (
    <div className="koje-gallery-overlay" onClick={onClose}>
      <div
        className="koje-gallery-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="ul-admin-header">
          <h1 style={{ fontSize: "1.2rem" }}>Image Library</h1>
          <div className="ul-admin-actions">
            <label className="ul-upload-btn">
              {uploading ? "Uploading…" : "Upload new"}
              <input
                type="file"
                accept="image/*"
                hidden
                disabled={uploading}
                onChange={handleUpload}
              />
            </label>
            <button
              type="button"
              className="ul-btn ul-btn--sm ul-btn--outline"
              onClick={onClose}
            >
              Close
            </button>
          </div>
        </div>

        {loading ? (
          <p>Loading images…</p>
        ) : assets.length === 0 ? (
          <p>No images yet. Upload your first one.</p>
        ) : (
          <div className="koje-gallery-grid">
            {assets.map((asset) => (
              <button
                key={asset.id}
                type="button"
                className="koje-gallery-item"
                onClick={() =>
                  onPick(asset.absolute_url, asset.original_name ?? "")
                }
                title={asset.original_name ?? undefined}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={asset.url} alt={asset.original_name ?? ""} />
                <span
                  className="koje-gallery-del"
                  onClick={(e) => handleDelete(asset, e)}
                  role="button"
                  aria-label="Delete image"
                >
                  ×
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
