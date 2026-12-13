import { Suspense } from "react";
import EventsListing from "@/components/guest/eventsListing";

export const metadata = {
  title: "Events | Koje Group",
  description: "Discover and register for upcoming Koje Group events.",
};

export default function EventsPage() {
  return (
    <main>
      {/* No breadcrumb hero: the listing carries its own heading, so the banner
          only repeated the title above it. */}
      {/* EventsListing reads ?filter= via useSearchParams, which opts its
          subtree into client-side rendering — Suspense keeps the rest static. */}
      <Suspense fallback={<p className="text-center ul-section-spacing">Loading events…</p>}>
        <EventsListing />
      </Suspense>
    </main>
  );
}
