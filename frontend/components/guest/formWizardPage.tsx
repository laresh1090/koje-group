"use client";

import { useSearchParams } from "next/navigation";
import FormWizard from "./formWizard";

/**
 * Reads the invite context out of the URL and hands it to the wizard.
 *
 * Split from the page so only this subtree is client-rendered: useSearchParams
 * opts everything below it out of prerendering, and it needs a Suspense
 * boundary above it during the static pass.
 */
export default function FormWizardPage({
  formKey,
  eventSlug: pinnedEventSlug,
  eventTitle,
}: {
  formKey: string;
  /**
   * Set by a per-event page. The event then comes from the route rather than
   * the query string, and the visitor cannot change it.
   */
  eventSlug?: string;
  eventTitle?: string;
}) {
  const params = useSearchParams();

  const raw = params.get("donation");
  const donationId = raw && /^\d+$/.test(raw) ? Number(raw) : undefined;

  // Arrived from an event page: preselect that event in the wizard's event
  // question, so nobody has to find it again in the dropdown. A route-pinned
  // event wins — it is part of the URL, not a suggestion.
  const eventSlug = pinnedEventSlug ?? params.get("event") ?? undefined;

  return (
    <FormWizard
      formKey={formKey}
      donationId={donationId}
      eventSlug={eventSlug}
      eventTitle={eventTitle}
      pinnedToEvent={Boolean(pinnedEventSlug)}
    />
  );
}
