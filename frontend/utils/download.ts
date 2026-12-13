import { API_URL, getToken } from "@/utils/api";

/**
 * Download an authenticated file from the API.
 *
 * A plain <a href> cannot be used: admin exports require the bearer token, and
 * an anchor sends no Authorization header. Fetch it, then hand the browser a
 * blob URL.
 */
export async function downloadAuthedFile(
  path: string,
  filename: string
): Promise<void> {
  const token = getToken();

  const res = await fetch(`${API_URL}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });

  if (!res.ok) {
    throw new Error(`Download failed (${res.status})`);
  }

  const blob = await res.blob();
  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();

  URL.revokeObjectURL(url);
}
