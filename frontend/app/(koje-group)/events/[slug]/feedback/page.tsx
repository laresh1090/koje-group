import { cache, Suspense } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { API_URL, type EventItem } from "@/utils/api";
import FormWizardPage from "@/components/guest/formWizardPage";

// Same shape as the event page's fetch: live data, no cache window, so an
// event unpublished or a form switched off takes effect immediately.
const getEvent = cache(async (slug: string): Promise<EventItem | null> => {
  const res = await fetch(`${API_URL}/events/${slug}`, {
    headers: { Accept: "application/json" },
    cache: "no-store",
  });
  if (!res.ok) return null;
  const json = (await res.json()) as { data: EventItem };
  return json.data;
});

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const event = await getEvent(slug);
  if (!event) return { title: "Event not found | Koje Group" };

  return {
    title: `Feedback: ${event.title} | Koje Group`,
    description: `Tell us how ${event.title} went.`,
  };
}

/**
 * Post-event feedback for one event.
 *
 * The event is pinned by the URL rather than asked as a question, so feedback
 * can never be filed against the wrong event. The backend re-checks the same
 * thing on submit — this page only decides what to show.
 */
export default async function EventFeedbackPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const event = await getEvent(slug);

  if (!event) notFound();

  return (
    <main>
      <section className="ul-wz-page">
        <div className="ul-container">
          <Suspense fallback={<div className="ul-wizard-state">Loading…</div>}>
            <FormWizardPage
              formKey="feedback"
              eventSlug={slug}
              eventTitle={event.title}
            />
          </Suspense>
        </div>
      </section>
    </main>
  );
}
