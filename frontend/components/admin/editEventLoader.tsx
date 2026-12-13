"use client";

import { useEffect, useState } from "react";
import { admin, type EventItem } from "@/utils/api";
import EventForm from "@/components/admin/eventForm";

export default function EditEventLoader({ slug }: { slug: string }) {
  const [event, setEvent] = useState<EventItem | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    admin.events
      .show(slug)
      .then((res) => setEvent(res.data))
      .catch(() => setError("Event not found."))
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) return <p>Loading event…</p>;
  if (error || !event) return <p style={{ color: "var(--ttRed)" }}>{error}</p>;

  return <EventForm event={event} />;
}
