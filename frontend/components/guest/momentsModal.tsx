"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import ModalComponent from "@/utils/modal";

export type MomentPhoto = {
  /** Still image. For a video slide this is the poster frame. */
  image: string;
  title: string;
  /** Which event the photo belongs to. */
  category: string;
  /** Set to make this slide a video. `image` is then its poster frame. */
  video?: string;
  /** Phone-shot clip, so it is capped near its native width rather than
      blown up to fill the stage. */
  portrait?: boolean;
};

type Props = {
  photos: MomentPhoto[];
  /** Modal heading — usually the event title. */
  title: string;
  show: boolean;
  onHide: () => void;
  /** Which set is being shown, so the empty state and labels read correctly. */
  mode?: "photos" | "videos";
};

/**
 * Event photo viewer, styled as the theme's immersive lightbox rather than a
 * white dialog: the backdrop carries the frame, the photo is the whole subject,
 * and the controls float on glass over it.
 *
 * Adds a thumbnail strip under the stage so a visitor can see the rest of the
 * set and jump straight to one instead of paging through blind.
 */
export default function MomentsModal({ photos, title, show, onHide, mode = "photos" }: Props) {
  const [index, setIndex] = useState(0);
  const stripRef = useRef<HTMLDivElement>(null);
  /** One slot per slide; only video slides fill theirs. */
  const videoRefs = useRef<(HTMLVideoElement | null)[]>([]);

  const next = () => setIndex((i) => (i === photos.length - 1 ? 0 : i + 1));
  const prev = () => setIndex((i) => (i === 0 ? photos.length - 1 : i - 1));

  /* Every opening starts at the beginning of whichever set was asked for.
     Reopening the same event must reset too, hence tracking `show` and not
     just `title`, and `mode` is in the key so switching from photos to videos
     on an already-open card starts that set from the top rather than keeping
     the previous position. Adjusted during render rather than in an effect,
     which would cascade an extra render each time. */
  const [openKey, setOpenKey] = useState(`${show}:${title}:${mode}`);
  if (openKey !== `${show}:${title}:${mode}`) {
    setOpenKey(`${show}:${title}:${mode}`);
    setIndex(0);
  }

  // Arrow keys page the set; Escape closes. Bound only while open, so it is
  // not competing with the rest of the page.
  useEffect(() => {
    if (!show) return;

    const onKey = (e: KeyboardEvent) => {
      /* Arrow keys seek within a focused video, so paging the gallery would
         fight its controls. Escape still closes from anywhere. */
      const onVideo = (e.target as HTMLElement | null)?.tagName === "VIDEO";
      if (e.key === "ArrowRight" && !onVideo) next();
      if (e.key === "ArrowLeft" && !onVideo) prev();
      if (e.key === "Escape") onHide();
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // `next`/`prev` only close over setIndex, so they need no dep tracking.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show, photos.length]);

  // Keep the active thumbnail in view as the selection moves.
  useEffect(() => {
    const active = stripRef.current?.children[index] as HTMLElement | undefined;
    active?.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
  }, [index]);

  /* Video slides are mounted alongside the photos and merely faded out, so a
     playing video would keep going — audible — after the visitor pages away or
     closes the dialog. Pause anything that is not the current slide, and
     rewind it so reopening starts from the top rather than mid-clip. */
  useEffect(() => {
    for (const [i, el] of videoRefs.current.entries()) {
      if (!el) continue;
      if (i !== index || !show) {
        el.pause();
        if (!show) el.currentTime = 0;
      }
    }
  }, [index, show]);

  /* Lazy loading cannot be left to the browser here: every photo is mounted
     from the start, just transparent, so it may treat them all as visible and
     fetch the lot. Eagerness is decided by distance from the current photo —
     the one on screen plus its immediate neighbours, so paging either way has
     the next image already in flight.

     Derived during render rather than accumulated in state: `loading` governs
     the first fetch only. Once a photo has been requested the element stays
     mounted and the browser holds it, so a photo falling back to `lazy` after
     the visitor pages away costs nothing and is never re-fetched. */
  const isNearCurrent = (i: number) => Math.abs(i - index) <= 1;

  const current = photos[index];

  return (
    <ModalComponent
      show={show}
      onHide={onHide}
      centered
      dialogClassName="gallery-modal koje-lightbox"
      size="xl"
    >
      <button
        type="button"
        className="koje-lightbox-close"
        onClick={onHide}
        aria-label="Close"
      >
        <i className="bi bi-x-lg"></i>
      </button>

      {!current ? (
        <p className="koje-lightbox-empty">
          {mode === "videos"
            ? "Video from this event is coming soon."
            : "Photos from this event are coming soon."}
        </p>
      ) : (
        <>
          <div className="koje-lightbox-stage">
            {photos.length > 1 && (
              <button
                type="button"
                className="gallery-nav-btn gallery-prev"
                onClick={prev}
                aria-label={mode === "videos" ? "Previous video" : "Previous photo"}
              >
                <i className="bi bi-chevron-left"></i>
              </button>
            )}

            {/* Every photo is rendered and stacked, with only the active one
                at full opacity. Swapping a single `src` (or keying the element
                by it) tore the old photo down before the new one had decoded,
                which is the blank flash between slides. Keeping them mounted
                makes the change a pure opacity cross-fade, and the browser
                holds each decode rather than repeating it on every visit.

                Explicit dimensions rather than `fill`: the stage sizes the
                photo by viewport height, which `fill` would override. These
                values only establish the ratio. */}
            <div className="koje-lightbox-frame">
              {photos.map((photo, i) =>
                photo.video ? (
                  /* `preload="none"` is the important part: a video slide is
                     mounted with all the others from the moment the dialog
                     opens, so anything more would pull megabytes for a clip
                     nobody has asked to watch. The poster is a normal image,
                     so the slide still looks like the others until played. */
                  <video
                    key={photo.video}
                    ref={(el) => {
                      videoRefs.current[i] = el;
                    }}
                    className={`gallery-image koje-lightbox-video${
                      photo.portrait ? " koje-lightbox-video-portrait" : ""
                    }${i === index ? " is-active" : ""}`}
                    src={photo.video}
                    poster={photo.image}
                    controls
                    playsInline
                    preload="none"
                    aria-label={photo.title}
                    aria-hidden={i !== index}
                    tabIndex={i === index ? undefined : -1}
                  />
                ) : (
                  <Image
                    key={photo.image}
                    src={photo.image}
                    className={`gallery-image${i === index ? " is-active" : ""}`}
                    alt={photo.title}
                    width={1200}
                    height={800}
                    /* The stage is capped at ~72vh, so a landscape photo is
                       never as wide as the dialog — asking for 90vw fetched
                       roughly four times the pixels actually shown, and each
                       new width costs the shared host a fresh encode. */
                    sizes="(min-width: 992px) 1080px, 100vw"
                    // The open photo and its neighbours load; the rest wait
                    // until the visitor pages near them.
                    loading={isNearCurrent(i) ? "eager" : "lazy"}
                    aria-hidden={i !== index}
                  />
                )
              )}
            </div>

            {/* Position sits on the photo rather than under it — the counter is
                worth keeping, but not at the cost of the stage's height. */}
            {photos.length > 1 && (
              <span className="koje-lightbox-counter">
                {index + 1} / {photos.length}
              </span>
            )}

            {photos.length > 1 && (
              <button
                type="button"
                className="gallery-nav-btn gallery-next"
                onClick={next}
                aria-label={mode === "videos" ? "Next video" : "Next photo"}
              >
                <i className="bi bi-chevron-right"></i>
              </button>
            )}
          </div>

          {/* No caption block under the stage: it competed with the photo for
              height and forced the image to crop. The caption text lives on
              the image's alt and each thumbnail's aria-label instead, so the
              information is still there for anyone who cannot see the photo. */}

          {photos.length > 1 && (
            <div className="koje-lightbox-strip" ref={stripRef}>
              {photos.map((photo, i) => (
                <button
                  key={photo.image}
                  type="button"
                  className={`koje-lightbox-thumb${i === index ? " is-active" : ""}`}
                  onClick={() => setIndex(i)}
                  aria-label={
                    photo.video
                      ? `Play video ${i + 1}: ${photo.title}`
                      : `View photo ${i + 1}: ${photo.title}`
                  }
                  aria-current={i === index}
                >
                  {/* Marks the video slide in a strip of otherwise identical
                      stills, so it is findable without playing each one. */}
                  {photo.video && (
                    <span className="koje-lightbox-thumb-play" aria-hidden="true">
                      <i className="bi bi-play-fill"></i>
                    </span>
                  )}
                  {/* 104x70 slot (78x54 on small phones). Without a size hint
                      each thumbnail would pull the full-resolution photo — ten
                      of them, for a strip barely 100px tall. */}
                  <Image src={photo.image} alt="" width={104} height={70} sizes="104px" />
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </ModalComponent>
  );
}
