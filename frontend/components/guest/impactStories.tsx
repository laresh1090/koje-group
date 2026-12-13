"use client";

import { useState } from "react";
import Image from "next/image";
import ModalComponent from "@/utils/modal";

export type ImpactStory = {
  /** Full name, as they want to be credited. */
  name: string;
  /** e.g. "24 · Lagos" — free text so it can stay vague where consent requires. */
  meta: string;
  photo: string;
  /** The programme they came through, shown as a pill. */
  programme: string;
  /** One or two lines on the card. The full story lives in `journey`. */
  summary: string;
  /** Where they started. Shown in the modal. */
  before: string;
  /** Where they are now. Shown in the modal. */
  after: string;
  /** The full write-up, one paragraph per entry. */
  journey: string[];
  /** Optional pull-quote in their own words. */
  quote?: string;
};

function StoryCard({
  story,
  onOpen,
}: {
  story: ImpactStory;
  onOpen: () => void;
}) {
  return (
    <div className="col">
      <article className="koje-story">
        <div className="koje-story-img">
          <Image
            src={story.photo}
            alt={story.name}
            fill
            sizes="(min-width: 992px) 33vw, (min-width: 768px) 50vw, 100vw"
          />
          <span className="koje-story-programme">{story.programme}</span>
        </div>

        <div className="koje-story-body">
          <h3 className="koje-story-name">{story.name}</h3>
          <p className="koje-story-meta">{story.meta}</p>
          <p className="koje-story-summary">{story.summary}</p>

          <button type="button" className="koje-story-toggle" onClick={onOpen}>
            Read their story
            <i className="bi bi-arrow-right"></i>
          </button>
        </div>
      </article>
    </div>
  );
}

export default function ImpactStories({ stories }: { stories: ImpactStory[] }) {
  const [open, setOpen] = useState<ImpactStory | null>(null);

  return (
    <section className="ul-team ul-section-spacing koje-band-tint">
      <div className="ul-container">
        <div className="ul-section-heading justify-content-center text-center wow animate__fadeInUp">
          <div>
            <span className="ul-section-sub-title">Faces of Impact</span>
            <h2 className="ul-section-title">
              The People We Have Trained &amp; Empowered
            </h2>
            <p className="ul-section-descr koje-measure">
              Real people who came to us with a skill and no platform, and left
              with a trade, a job or a business of their own.
            </p>
          </div>
        </div>

        <div className="row row-cols-lg-3 row-cols-md-2 row-cols-1 gy-4 wow animate__fadeInUp">
          {stories.map((story) => (
            <StoryCard
              key={story.name}
              story={story}
              onOpen={() => setOpen(story)}
            />
          ))}
        </div>
      </div>

      <ModalComponent
        show={open !== null}
        onHide={() => setOpen(null)}
        centered
        dialogClassName="koje-story-modal"
        size="lg"
      >
        {open && (
          <div className="koje-story-full">
            <button
              type="button"
              className="koje-story-full-close"
              onClick={() => setOpen(null)}
              aria-label="Close"
            >
              <i className="bi bi-x-lg"></i>
            </button>

            {/* Left rail: portrait and identity on the brand gradient. */}
            <div className="koje-story-full-head">
              {/* Fixed 118px circle (78px on mobile), so it takes explicit
                  dimensions rather than `fill` — the CSS sizes it either way. */}
              <Image src={open.photo} alt={open.name} width={118} height={118} />
              <div>
                <span className="koje-story-full-programme">
                  {open.programme}
                </span>
                <h3 className="koje-story-full-name">{open.name}</h3>
                <p className="koje-story-full-meta">{open.meta}</p>
              </div>
            </div>

            {/* Right panel: the written account, scrolling on its own. */}
            <div className="koje-story-full-body">
              {/* The written account. */}
              <div>
                <dl className="koje-story-arc">
                  <div>
                    <dt>Where they started</dt>
                    <dd>{open.before}</dd>
                  </div>
                  <div>
                    <dt>Where they are now</dt>
                    <dd>{open.after}</dd>
                  </div>
                </dl>

                <div className="koje-story-journey">
                  {open.journey.map((para, i) => (
                    <p key={i}>{para}</p>
                  ))}
                </div>

                {open.quote && (
                  <blockquote className="koje-story-full-quote">
                    <i className="flaticon-quote-1"></i>
                    <p>{open.quote}</p>
                    <cite>{open.name}</cite>
                  </blockquote>
                )}
              </div>
            </div>
          </div>
        )}
      </ModalComponent>
    </section>
  );
}
