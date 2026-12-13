"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ApiError,
  originals,
  type OriginalsCollection,
  type OriginalsMeasurementField,
  type OriginalsOutfit,
  type OriginalsVideo,
} from "@/utils/api";

/**
 * Client-side data for the Koje Originals pages.
 *
 * The catalogue and guide are small and change rarely, so each is fetched once
 * per page load and shared: moving between the shop pages (and the header's
 * collection menu) does not refetch. A failed request is not cached, so
 * "Try again" really retries.
 */

type Catalogue = { collections: OriginalsCollection[]; outfits: OriginalsOutfit[] };
type Guide = { measurement_fields: OriginalsMeasurementField[]; video: OriginalsVideo | null };

let catalogueReq: Promise<Catalogue> | null = null;
let guideReq: Promise<Guide> | null = null;

function cached<T>(get: () => Promise<T> | null, set: (p: Promise<T> | null) => void, load: () => Promise<T>) {
  let p = get();
  if (!p) {
    p = load().catch((err) => {
      set(null);
      throw err;
    });
    set(p);
  }
  return p;
}

const loadCatalogue = () =>
  cached(
    () => catalogueReq,
    (p) => (catalogueReq = p),
    () => originals.catalogue()
  );

const loadGuide = () =>
  cached(
    () => guideReq,
    (p) => (guideReq = p),
    () => originals.guide()
  );

export type Loadable<T> = {
  data: T | null;
  loading: boolean;
  error: string | null;
  /** HTTP status of the failure (0 = could not reach the server). */
  status: number | null;
  retry: () => void;
};

function useLoad<T>(load: () => Promise<T>): Loadable<T> {
  const [state, setState] = useState<{ data: T | null; error: string | null; status: number | null; loading: boolean }>({
    data: null,
    error: null,
    status: null,
    loading: true,
  });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    load()
      .then((data) => live && setState({ data, error: null, status: null, loading: false }))
      .catch((err: unknown) =>
        live &&
        setState({
          data: null,
          loading: false,
          status: err instanceof ApiError ? err.status : 0,
          error:
            err instanceof ApiError && err.status === 0
              ? err.message
              : "We could not load this right now. Please try again.",
        })
      );
    return () => {
      live = false;
    };
    // `load` is a stable module-level function or keyed by `attempt`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt]);

  const retry = useCallback(() => {
    setState({ data: null, error: null, status: null, loading: true });
    setAttempt((a) => a + 1);
  }, []);

  return { ...state, retry };
}

export const useCatalogue = () => useLoad(loadCatalogue);

export const useGuide = () => useLoad(loadGuide);

/** One outfit by slug: from the shared catalogue when it is already loaded. An empty slug loads nothing. */
export function useOutfit(slug: string): Loadable<OriginalsOutfit> & { notFound: boolean } {
  const res = useLoad<OriginalsOutfit>(async () => {
    if (!slug) throw new ApiError("No outfit", 404);
    const cat = catalogueReq ? await catalogueReq.catch(() => null) : null;
    const hit = cat?.outfits.find((o) => o.slug === slug);
    return hit ?? (await originals.outfit(slug)).data;
  });
  const notFound = res.status === 404;
  return { ...res, notFound };
}
