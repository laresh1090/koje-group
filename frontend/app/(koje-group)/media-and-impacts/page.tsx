import Link from "@/components/layout/siteLink";

import ImpactTimeline, { type TimelineEvent } from "@/components/guest/impactTimeline";
import Partners, { type Partner } from "@/components/guest/partners";
import ImpactStories, { type ImpactStory } from "@/components/guest/impactStories";

export const metadata = {
  title: "Media & Impact | Koje Group",
  description:
    "Five editions, the people they reached, and what changed for them — the full record of Koje Group's events, free training and placements.",
};

/* ------------------------------------------------------------------ *
 * Page content.
 *
 * Held here as typed constants rather than fetched: there is no impact
 * API yet (no event_media, impact_stories or impact_metrics tables). The
 * shapes deliberately mirror what those tables would return, so swapping
 * a constant for a fetch later is a one-line change per section.
 * ------------------------------------------------------------------ */

/* Logo files live in /public/images/partners/ — see the README there to swap
   one. Each opens the partner's own site in a new tab. */
const PARTNERS: Partner[] = [
  { name: "Sterling Bank", logo: "/images/partners/sterling-bank.png", href: "https://sterling.ng" },
  { name: "Café One", logo: "/images/partners/cafe-one.png", href: "https://cafeone.ng" },
  { name: "Marriott Hotel", logo: "/images/partners/marriott.png", href: "https://www.marriott.com" },
  { name: "Made by Nigerians", logo: "/images/partners/mbn.png", href: "https://madebynigerians.com" },
  { name: "Torrista", logo: "/images/partners/torrista.png", href: "https://torrista.com" },
];

/* Order within a year is the order the cards appear, newest edition first.
   `edition` is the badge over the image; `date` now sits beside the venue,
   since the badge no longer carries it. */
const EVENTS: TimelineEvent[] = [
  {
    title: "Creative Founders Circle",
    edition: "2026",
    date: "2026",
    year: "2026",
    venue: "Cafe One, Sterling Bank",
    summary:
      "A purposeful room for founders building creative businesses, hosted with Sterling Bank at Cafe One — where pricing, production, hiring and the realities of growth are explored through honest, practical conversations.",
    image: "/images/cfc/_47A9781.jpg",
    photoKey: "founders-circle",
  },
  {
    title: "The Popup Market — 5th Edition",
    edition: "5th edition",
    date: "December 2025",
    year: "2025",
    venue: "Lagos Marriott Hotel, Ikeja",
    summary:
      "A festive edition of The Pop Up Market, bringing a curated selection of creative businesses to Marriott Hotel for a day of shopping, discovery and connection.",
    image: "/images/popup/edition-5/bta-3499.webp",
    photoKey: "popup-5",
  },
  {
    title: "The Popup Market — 4th Edition",
    edition: "4th edition",
    date: "2025",
    year: "2025",
    venue: "British Council Nigeria",
    summary:
      "Our fourth edition and second British Council experience — a focused marketplace connecting creative businesses with shoppers, creating space to discover, showcase and sell.",
    image: "/images/popup/edition-4/bta-4963.webp",
    photoKey: "popup-4",
  },
  {
    title: "The Popup Market — Creative Economy Edition",
    edition: "3rd edition",
    date: "2025",
    year: "2025",
    venue: "British Council Nigeria",
    summary:
      "Our third edition, delivered as part of Creative Economy Week at the British Council — combining a vibrant marketplace with creative activities, bringing businesses, creatives and audiences together to shop, connect and experience the creative economy.",
    image: "/images/popup/edition-3/bta-4978.webp",
    photoKey: "popup-3",
  },
  {
    title: "The Popup Market — 2nd Edition",
    edition: "2nd edition",
    date: "December 2024",
    year: "2024",
    venue: "Lagos Marriott Hotel, Ikeja",
    summary:
      "A festive edition of The Pop Up Market at Marriott Hotel, Ikeja, bringing creative businesses and shoppers together for the season.",
    image: "/images/popup/edition-2/bta-3256.webp",
    photoKey: "popup-2",
  },
  {
    title: "The Popup Market — 1st Edition",
    edition: "1st edition",
    date: "Easter 2024",
    year: "2024",
    venue: "Lagos Marriott Hotel, Ikeja",
    summary:
      "An Easter edition of The Pop Up Market at Marriott Hotel, Ikeja, giving creative businesses a curated space to showcase and sell.",
    image: "/images/popup/edition-1/bta-3236.webp",
    photoKey: "popup-1",
    /* Press coverage sits on the edition it is about rather than in a section
       of its own — one article could not fill a full-width band, and it means
       more to a reader beside the event than listed apart from it. Followed
       rather than nofollowed: this is editorial coverage, not a paid
       placement. (It is the outlet linking back that carries search weight,
       not this link out.) */
    press: {
      outlet: "Vanguard",
      href: "https://www.vanguardngr.com/2025/01/koje-initiative-lagos-marriott-hotel-hosts-lagos-pop-up-market/",
    },
  },
];

/* Event photos. `category` matches an event's `photoKey`, which is what
   its "View Featured Moments" button opens. */
/* Event photos and videos. `category` matches an event's `photoKey`, which is
   what its "View Featured Moments" button opens.

   The pop-up market sets are the photographer's originals, resized to 2000px
   and re-encoded as WebP — the sources were up to 4416px and 6MB each, which
   is far more than the site ever displays and slow for this host to re-encode
   on demand. An entry with `video` becomes a video slide, with `image` as its
   poster frame.

   Captions name the edition rather than describing the moment: nobody in
   these photos has been asked whether they want to be described on the site,
   and a wrong guess about what someone is doing is worse than none. */
const PHOTOS = [
  /* Creative Founders Circle films. Portrait, shot on a phone, so they are
     capped near their native width in the viewer rather than blown up.
     Captions name the session rather than the speaker: nobody in these clips
     has been asked whether they want to be named on the site. */
  {
    image: "/images/popup/posters/cfc-1.webp",
    title: "From the Creative Founders Circle",
    category: "founders-circle",
    video: "/videos/cfc-1.mp4",
    portrait: true,
  },
  {
    image: "/images/popup/posters/cfc-3.webp",
    title: "From the Creative Founders Circle",
    category: "founders-circle",
    video: "/videos/cfc-3.mp4",
    portrait: true,
  },
  {
    image: "/images/popup/posters/cfc-5.webp",
    title: "From the Creative Founders Circle",
    category: "founders-circle",
    video: "/videos/cfc-5.mp4",
    portrait: true,
  },
  {
    image: "/images/cfc/_47A9781.jpg",
    title: "The founders circle in session",
    category: "founders-circle",
  },
  {
    image: "/images/cfc/_47A9713.jpg",
    title: "Doors open at Cafe One",
    category: "founders-circle",
  },
  {
    image: "/images/cfc/_47A9718.jpg",
    title: "Founders settling in before the first session",
    category: "founders-circle",
  },
  {
    image: "/images/cfc/_47A9724.jpg",
    title: "Opening the room",
    category: "founders-circle",
  },
  {
    image: "/images/cfc/_47A9747.jpg",
    title: "Working through pricing",
    category: "founders-circle",
  },
  {
    image: "/images/cfc/_47A9751.jpg",
    title: "Questions from the floor",
    category: "founders-circle",
  },
  {
    image: "/images/cfc/_47A9777.jpg",
    title: "Talking through production",
    category: "founders-circle",
  },
  {
    image: "/images/cfc/_47A9799.jpg",
    title: "Comparing notes between sessions",
    category: "founders-circle",
  },
  {
    image: "/images/cfc/_47A9816.jpg",
    title: "Hiring, discussed properly",
    category: "founders-circle",
  },
  {
    image: "/images/cfc/_47A9819.jpg",
    title: "Closing the circle",
    category: "founders-circle",
  },
  {
    image: "/images/popup/posters/popup-highlight.webp",
    title: "Highlights from the fifth edition",
    category: "popup-5",
    video: "/videos/popup-highlight.mp4",
  },
  {
    image: "/images/popup/posters/popup-clip-1.webp",
    title: "From the day, fifth edition",
    category: "popup-5",
    video: "/videos/popup-clip-1.mp4",
    portrait: true,
  },
  {
    image: "/images/popup/edition-5/bta-3420.webp",
    title: "The Popup Market, 5th edition",
    category: "popup-5",
  },
  {
    image: "/images/popup/edition-5/bta-3426.webp",
    title: "The Popup Market, 5th edition",
    category: "popup-5",
  },
  {
    image: "/images/popup/edition-5/bta-3427.webp",
    title: "The Popup Market, 5th edition",
    category: "popup-5",
  },
  {
    image: "/images/popup/edition-5/bta-3446.webp",
    title: "The Popup Market, 5th edition",
    category: "popup-5",
  },
  {
    image: "/images/popup/edition-5/bta-3451.webp",
    title: "The Popup Market, 5th edition",
    category: "popup-5",
  },
  {
    image: "/images/popup/edition-5/bta-3462.webp",
    title: "The Popup Market, 5th edition",
    category: "popup-5",
  },
  {
    image: "/images/popup/edition-5/bta-3479.webp",
    title: "The Popup Market, 5th edition",
    category: "popup-5",
  },
  {
    image: "/images/popup/edition-5/bta-3491.webp",
    title: "The Popup Market, 5th edition",
    category: "popup-5",
  },
  {
    image: "/images/popup/edition-5/bta-3499.webp",
    title: "The Popup Market, 5th edition",
    category: "popup-5",
  },
  {
    image: "/images/popup/edition-5/bta-3532-1-.webp",
    title: "The Popup Market, 5th edition",
    category: "popup-5",
  },
  {
    image: "/images/popup/edition-5/bta-3532.webp",
    title: "The Popup Market, 5th edition",
    category: "popup-5",
  },
  {
    image: "/images/popup/edition-5/bta-3563.webp",
    title: "The Popup Market, 5th edition",
    category: "popup-5",
  },
  {
    image: "/images/popup/posters/popup-clip-2.webp",
    title: "From the day, fourth edition",
    category: "popup-4",
    video: "/videos/popup-clip-2.mp4",
    portrait: true,
  },
  {
    image: "/images/popup/edition-4/bta-4963.webp",
    title: "The Popup Market, 4th edition",
    category: "popup-4",
  },
  {
    image: "/images/popup/edition-4/bta-4973.webp",
    title: "The Popup Market, 4th edition",
    category: "popup-4",
  },
  {
    image: "/images/popup/edition-4/bta-4988.webp",
    title: "The Popup Market, 4th edition",
    category: "popup-4",
  },
  {
    image: "/images/popup/edition-4/bta-4991.webp",
    title: "The Popup Market, 4th edition",
    category: "popup-4",
  },
  {
    image: "/images/popup/edition-4/bta-5006.webp",
    title: "The Popup Market, 4th edition",
    category: "popup-4",
  },
  {
    image: "/images/popup/edition-4/bta-5031.webp",
    title: "The Popup Market, 4th edition",
    category: "popup-4",
  },
  {
    image: "/images/popup/edition-4/bta-5090.webp",
    title: "The Popup Market, 4th edition",
    category: "popup-4",
  },
  {
    image: "/images/popup/edition-4/bta-5141.webp",
    title: "The Popup Market, 4th edition",
    category: "popup-4",
  },
  {
    image: "/images/popup/edition-4/bta-5143.webp",
    title: "The Popup Market, 4th edition",
    category: "popup-4",
  },
  {
    image: "/images/popup/edition-4/bta-5162.webp",
    title: "The Popup Market, 4th edition",
    category: "popup-4",
  },
  {
    image: "/images/popup/edition-4/bta-5167.webp",
    title: "The Popup Market, 4th edition",
    category: "popup-4",
  },
  {
    image: "/images/popup/edition-3/bta-4678.webp",
    title: "The Popup Market, Creative Economy edition",
    category: "popup-3",
  },
  {
    image: "/images/popup/edition-3/bta-4779.webp",
    title: "The Popup Market, Creative Economy edition",
    category: "popup-3",
  },
  {
    image: "/images/popup/edition-3/bta-4816.webp",
    title: "The Popup Market, Creative Economy edition",
    category: "popup-3",
  },
  {
    image: "/images/popup/edition-3/bta-4831.webp",
    title: "The Popup Market, Creative Economy edition",
    category: "popup-3",
  },
  {
    image: "/images/popup/edition-3/bta-4914.webp",
    title: "The Popup Market, Creative Economy edition",
    category: "popup-3",
  },
  {
    image: "/images/popup/edition-3/bta-4978.webp",
    title: "The Popup Market, Creative Economy edition",
    category: "popup-3",
  },
  {
    image: "/images/popup/edition-3/bta-5017.webp",
    title: "The Popup Market, Creative Economy edition",
    category: "popup-3",
  },
  {
    image: "/images/popup/edition-3/bta-5078.webp",
    title: "The Popup Market, Creative Economy edition",
    category: "popup-3",
  },
  {
    image: "/images/popup/edition-3/bta-5102.webp",
    title: "The Popup Market, Creative Economy edition",
    category: "popup-3",
  },
  {
    image: "/images/popup/edition-3/bta-5122.webp",
    title: "The Popup Market, Creative Economy edition",
    category: "popup-3",
  },
  {
    image: "/images/popup/edition-3/bta-5129.webp",
    title: "The Popup Market, Creative Economy edition",
    category: "popup-3",
  },
  {
    image: "/images/popup/edition-3/bta-5136.webp",
    title: "The Popup Market, Creative Economy edition",
    category: "popup-3",
  },
  {
    image: "/images/popup/edition-3/untitled-3171.webp",
    title: "The Popup Market, Creative Economy edition",
    category: "popup-3",
  },
  {
    image: "/images/popup/edition-3/untitled-3195.webp",
    title: "The Popup Market, Creative Economy edition",
    category: "popup-3",
  },
  {
    image: "/images/popup/edition-3/untitled-3244.webp",
    title: "The Popup Market, Creative Economy edition",
    category: "popup-3",
  },
  {
    image: "/images/popup/edition-3/untitled-3295.webp",
    title: "The Popup Market, Creative Economy edition",
    category: "popup-3",
  },
  {
    image: "/images/popup/edition-3/untitled-3308.webp",
    title: "The Popup Market, Creative Economy edition",
    category: "popup-3",
  },
  {
    image: "/images/popup/edition-3/untitled-3321.webp",
    title: "The Popup Market, Creative Economy edition",
    category: "popup-3",
  },
  {
    image: "/images/popup/edition-2/bta-3256.webp",
    title: "The Popup Market, 2nd edition",
    category: "popup-2",
  },
  {
    image: "/images/popup/edition-2/bta-3264.webp",
    title: "The Popup Market, 2nd edition",
    category: "popup-2",
  },
  {
    image: "/images/popup/edition-2/bta-3348.webp",
    title: "The Popup Market, 2nd edition",
    category: "popup-2",
  },
  {
    image: "/images/popup/edition-2/bta-3371.webp",
    title: "The Popup Market, 2nd edition",
    category: "popup-2",
  },
  {
    image: "/images/popup/edition-2/bta-3476.webp",
    title: "The Popup Market, 2nd edition",
    category: "popup-2",
  },
  {
    image: "/images/popup/edition-2/bta-3566.webp",
    title: "The Popup Market, 2nd edition",
    category: "popup-2",
  },
  {
    image: "/images/popup/edition-2/bta-3577.webp",
    title: "The Popup Market, 2nd edition",
    category: "popup-2",
  },
  {
    image: "/images/popup/edition-2/bta-3590.webp",
    title: "The Popup Market, 2nd edition",
    category: "popup-2",
  },
  {
    image: "/images/popup/edition-1/bta-3236.webp",
    title: "The Popup Market, 1st edition",
    category: "popup-1",
  },
  {
    image: "/images/popup/edition-1/bta-3238.webp",
    title: "The Popup Market, 1st edition",
    category: "popup-1",
  },
  {
    image: "/images/popup/edition-1/bta-3245.webp",
    title: "The Popup Market, 1st edition",
    category: "popup-1",
  },
  {
    image: "/images/popup/edition-1/bta-3249.webp",
    title: "The Popup Market, 1st edition",
    category: "popup-1",
  },
  {
    image: "/images/popup/edition-1/bta-3258.webp",
    title: "The Popup Market, 1st edition",
    category: "popup-1",
  },
  {
    image: "/images/popup/edition-1/bta-3261.webp",
    title: "The Popup Market, 1st edition",
    category: "popup-1",
  },
  {
    image: "/images/popup/edition-1/bta-3267.webp",
    title: "The Popup Market, 1st edition",
    category: "popup-1",
  },
  {
    image: "/images/popup/edition-1/bta-3269.webp",
    title: "The Popup Market, 1st edition",
    category: "popup-1",
  },
  {
    image: "/images/popup/edition-1/bta-3277.webp",
    title: "The Popup Market, 1st edition",
    category: "popup-1",
  },
  {
    image: "/images/popup/edition-1/bta-3283.webp",
    title: "The Popup Market, 1st edition",
    category: "popup-1",
  },
  {
    image: "/images/popup/edition-1/bta-3293.webp",
    title: "The Popup Market, 1st edition",
    category: "popup-1",
  },
  {
    image: "/images/popup/edition-1/bta-3315.webp",
    title: "The Popup Market, 1st edition",
    category: "popup-1",
  },
  {
    image: "/images/popup/edition-1/bta-3338.webp",
    title: "The Popup Market, 1st edition",
    category: "popup-1",
  },
  {
    image: "/images/popup/edition-1/bta-3377.webp",
    title: "The Popup Market, 1st edition",
    category: "popup-1",
  },
];


/* Placeholder people and photos. Every name, detail and portrait here is
   invented — replace with real stories once written consent is on file.
   Until then the section stays off the live site, but is left on in dev so
   it can still be worked on. */
const SHOW_STORIES = process.env.NODE_ENV !== "production";

const STORIES: ImpactStory[] = [
  {
    name: "Chidera Okonkwo",
    meta: "22 · Lagos · Free Skills Training, 2024 cohort",
    photo: "/images/stories/placeholder-1.png",
    programme: "Free Training",
    summary:
      "Joined the first tailoring cohort with no machine and no experience. Now works full time in our production unit.",
    before: "Left school with no trade, no machine of her own, and no way to pay for training.",
    after: "Works full time in the Koje production unit and takes private commissions at weekends.",
    journey: [
      "Chidera came to the December 2024 pop-up as a shopper. She spent most of the afternoon at one stall asking how the pieces were made, and left with a flyer for the training cohort that started the following month.",
      "She had never used an industrial machine. The first fortnight was slow — straight seams, then curves, then finishing. By week three she had made a shirt good enough to sell, and it sold at the next market.",
      "She finished the six-week cohort at the top of her intake and was offered a place in our production unit. Two years on she runs her own line of orders at weekends, using the workshop after hours.",
    ],
    quote:
      "I came because it was free and I had nothing else that month. I stayed because by week three I had made something someone actually paid me for.",
  },
  {
    name: "Tobi Adeyemi",
    meta: "26 · Lagos · Internship, 2025 intake",
    photo: "/images/stories/placeholder-2.png",
    programme: "Internship",
    summary:
      "Two years of applications and no interviews. A six-month placement in our media arm turned that around.",
    before: "Two years of applications, no interviews, and no portfolio to show for any of it.",
    after: "Completed a six-month placement in the Koje media arm and now works at a partner studio.",
    journey: [
      "Tobi had the qualification and none of the proof. Every studio he applied to wanted work he could only have made by already having the job.",
      "He joined the 2025 intake and spent six months on real campaigns — shooting vendors at the markets, cutting the Vision Screen spots, sitting in on client briefings. Nothing was shadowing; everything he worked on shipped.",
      "He left with a reel of work that was actually broadcast and a reference from the team. A partner studio hired him within a month of finishing, and they have taken an intern from every cohort since.",
    ],
    quote:
      "Nobody would give me the first job because I had never had a first job. Koje gave me the work, and the work gave me the proof.",
  },
  {
    name: "Amaka Eze",
    meta: "31 · Lagos · Free vendor stall, 2024",
    photo: "/images/stories/placeholder-3.png",
    programme: "Free Stall",
    summary:
      "Sold from home for three years, priced out of every market. One free stall changed the trajectory.",
    before: "Sold from home for three years and could not afford a stall at any market in the city.",
    after: "Has traded at three editions, and now rents her own retail space in Lagos.",
    journey: [
      "Amaka had been making and selling from her flat since 2021. The markets that would have put her in front of buyers all charged more for a weekend than she cleared in a month.",
      "She took one of the stalls we reserve at no cost for makers in exactly that position. She sold out on the Saturday of her first edition and came back on the Sunday with everything left in her flat.",
      "She has traded at three editions since, the last two as a paying vendor by her own choice. In 2026 she signed the lease on a small retail space of her own.",
    ],
    quote:
      "One weekend on that floor did more for me than a year of posting online.",
  },
];

export default function MediaAndImpactsPage() {
  return (
    <main>
      {/* Hero and call-to-action merged into one band. They used to be two
          sections at opposite ends of the page — a plain title bar at the top
          and the same photo again behind the CTA at the bottom. Merging keeps
          the market photo (the one worth showing) and lifts the three actions
          to where a visitor sees them first, without doubling the page height:
          the band keeps the breadcrumb's spacing rather than the CTA's. */}
      <section className="ul-breadcrumb koje-page-hero">
        <div className="ul-container">
          <span className="ul-section-sub-title">Be Part of Something Bigger</span>
          <h2 className="ul-breadcrumb-title">Media &amp; Impact</h2>
          <p className="koje-page-hero-descr">
            Every edition we have hosted, the people they reached, and what
            changed for them. We are looking for partners, volunteers and donors
            to help us create the next one.
          </p>

          <div className="koje-cta-btns koje-page-hero-btns">
            <Link href="/partner" className="ul-btn">
              <i className="flaticon-fast-forward-double-right-arrows-symbol"></i> Partner With Us
            </Link>
            <Link href="/volunteer" className="ul-btn ul-btn--outline">
              <i className="flaticon-fast-forward-double-right-arrows-symbol"></i> Volunteer
            </Link>
            <Link href="/donate" className="ul-btn ul-btn--outline">
              <i className="flaticon-fast-forward-double-right-arrows-symbol"></i> Donate
            </Link>
          </div>

          <ul className="ul-breadcrumb-nav">
            <li><Link href="/">Home</Link></li>
            <li><span className="separator"><i className="flaticon-right"></i></span></li>
            <li>Media &amp; Impact</li>
          </ul>
        </div>
      </section>

      <ImpactTimeline events={EVENTS} photos={PHOTOS} />

      {/* The people in STORIES are placeholders, so the section is kept off the
          live site until the real ones are ready — but left visible while
          developing so it can still be worked on. NODE_ENV is inlined at build
          time, so the production bundle drops the section entirely rather than
          shipping it hidden. */}
      {SHOW_STORIES && <ImpactStories stories={STORIES} />}

      <Partners
        partners={PARTNERS}
        subtitle="Our Partners"
        title="The Partners Who Make It Possible"
      />

    </main>
  );
}
