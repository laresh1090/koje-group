/**
 * Make a photo small enough to upload quickly before it leaves the browser.
 *
 * Banners are shown at most ~2000px wide, so a 4000px, 5 MB phone photo is
 * mostly wasted bytes — and on a slow connection it can take minutes to send.
 * Resizing to 2000px and saving as JPEG/WebP usually lands well under 500 KB.
 *
 * GIFs (may be animated) and SVGs are sent as they are, and so is anything
 * that comes out bigger than the original, or that the browser can't decode.
 */
const MAX_SIDE = 2000;
const QUALITY = 0.85;

export async function shrinkImage(file: File): Promise<File> {
  if (!file.type.startsWith("image/") || /gif|svg/.test(file.type)) return file;
  if (file.size < 300 * 1024) return file;

  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const width = Math.round(bitmap.width * scale);
    const height = Math.round(bitmap.height * scale);

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();

    // PNGs may have see-through parts, which JPEG would turn black — use WebP.
    const type = file.type === "image/png" ? "image/webp" : "image/jpeg";
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, type, QUALITY)
    );
    if (!blob || blob.size >= file.size) return file;

    const ext = type === "image/webp" ? "webp" : "jpg";
    const name = file.name.replace(/\.[^.]+$/, "") + "." + ext;
    return new File([blob], name, { type });
  } catch {
    return file;
  }
}
