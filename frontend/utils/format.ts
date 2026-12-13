/**
 * Parse an event datetime as a *wall-clock* time.
 *
 * Event times mean "3pm at the venue" — they are not instants on a global
 * timeline, so they must NOT be shifted into the viewer's timezone. The API
 * sends them without a timezone suffix ("2026-08-01T15:00:00"); we build the
 * Date from its parts so the browser treats those numbers literally.
 *
 * A trailing "Z"/offset (older records, or created_at) is tolerated: it is
 * stripped so the displayed time still matches what was entered in the admin.
 */
export function parseEventDate(iso: string | null | undefined): Date | null {
  if (!iso) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?/.exec(iso);
  if (!m) {
    const fallback = new Date(iso);
    return Number.isNaN(fallback.getTime()) ? null : fallback;
  }
  const [, y, mo, d, h, mi, s] = m;
  return new Date(
    Number(y),
    Number(mo) - 1,
    Number(d),
    Number(h),
    Number(mi),
    Number(s ?? 0)
  );
}

export function formatEventDate(iso: string | null): string {
  const d = parseEventDate(iso);
  if (!d) return "";
  return d.toLocaleDateString(undefined, {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export function formatEventTime(iso: string | null): string {
  const d = parseEventDate(iso);
  if (!d) return "";
  return d.toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
}

export function formatShortDate(iso: string | null): string {
  const d = parseEventDate(iso);
  if (!d) return "";
  return d.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

/** Short date *with* the time — for campaign send times, where the hour matters. */
export function formatShortDateTime(iso: string | null): string {
  const d = parseEventDate(iso);
  if (!d) return "";
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

/**
 * Value for a `datetime-local` input ("YYYY-MM-DDTHH:MM") from an API datetime.
 * Uses the same wall-clock parsing so the admin sees back exactly what they set.
 */
export function toDateTimeLocalValue(iso: string | null): string {
  const d = parseEventDate(iso);
  if (!d) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export function isPast(iso: string | null): boolean {
  const d = parseEventDate(iso);
  if (!d) return false;
  return d.getTime() < Date.now();
}
