"use client";

import { useEffect, useState } from "react";
import { events as eventsApi, vendorInfo } from "@/utils/api";
import VendorLanding from "./vendorLanding";

/**
 * Finds the edition currently taking vendor applications, then hands its slug to
 * the landing page.
 *
 * There is no "current edition" endpoint and adding one would be a route whose
 * only job is to express a preference the frontend already holds — so this walks
 * the upcoming events and takes the first that is open. The list is short by
 * nature (a handful of editions), and the page renders fully without it: a
 * failure here costs the live tier prices and the apply button, not the page.
 */
export default function VendorLandingEvent() {
  const [slug, setSlug] = useState<string | undefined>();

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const list = await eventsApi.list({ upcoming: true });

        for (const event of list.data) {
          const info = await vendorInfo(event.slug).catch(() => null);

          if (cancelled) return;

          if (info?.data.accepts_applications) {
            setSlug(event.slug);
            return;
          }
        }
      } catch {
        // Evergreen content still renders; only the live edition is missing.
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  return <VendorLanding eventSlug={slug} />;
}
