/**
 * Koje Initiative programmes — one entry per card in "Our Programs &
 * Initiatives" on /initiative, and one page each at
 * /initiative/programmes/[slug].
 *
 * To add a programme, add an entry here; the card and its page follow.
 */
export type ProgrammeFact = { label: string; value: string };

export type InitiativeProgramme = {
  slug: string;
  title: string;
  /** One line under the title, and the card text on the initiative home. */
  tagline: string;
  /** Card and hero photo. */
  image: string;
  paragraphs: string[];
  highlights: string[];
  facts: ProgrammeFact[];
  gallery: string[];
};

export const PROGRAMMES: InitiativeProgramme[] = [
  {
    slug: "creative-founders-circle",
    title: "The Creative Founder's Circle",
    tagline:
      "An intimate room for founders building creative businesses — honest, practical conversations about growth.",
    image: "/images/cfc/_47A9781.jpg",
    paragraphs: [
      "The Creative Founder's Circle is a purposeful gathering for founders building creative businesses. Hosted with Sterling Bank at Cafe One, it brings a small group of founders together to talk openly about the parts of the journey that rarely make it onto social media.",
      "Pricing, production, hiring, cash flow and the realities of growth are explored through practical conversations with people who have done it — so every founder leaves with ideas they can use the following week, and a circle of peers to keep learning with.",
    ],
    highlights: [
      "Candid sessions with experienced founders and operators",
      "Practical talks on pricing, production and hiring",
      "Small-group format built for real conversation",
      "A network of peers facing the same challenges",
    ],
    facts: [
      { label: "Who it's for", value: "Founders of creative businesses" },
      { label: "Format", value: "Intimate roundtable and conversations" },
      { label: "Hosted with", value: "Sterling Bank, Cafe One" },
      { label: "Since", value: "2026" },
    ],
    gallery: [
      "/images/cfc/_47A9819.jpg",
      "/images/cfc/_47A9747.jpg",
      "/images/cfc/_47A9777.jpg",
      "/images/cfc/_47A9816.jpg",
    ],
  },
  {
    slug: "creative-business-summit",
    title: "The Creative Business Summit",
    tagline:
      "A space for creative entrepreneurs to learn, connect, gain insights, and build businesses that thrive.",
    image: "/images/popup/edition-4/bta-5141.webp",
    paragraphs: [
      "The Creative Business Summit brings creative entrepreneurs together with experts, investors and industry leaders for a day of learning and connection.",
      "Through talks, panels and workshops, the summit focuses on the business side of creativity — branding, funding, operations and scaling — helping creatives turn their talent into businesses that last.",
    ],
    highlights: [
      "Keynotes and panels from industry leaders",
      "Hands-on workshops on branding, funding and operations",
      "Networking with peers, partners and investors",
      "Insights tailored to the African creative economy",
    ],
    facts: [
      { label: "Who it's for", value: "Creative entrepreneurs and small businesses" },
      { label: "Format", value: "Talks, panels and workshops" },
      { label: "Location", value: "Lagos, Nigeria" },
    ],
    gallery: [
      "/images/popup/edition-4/bta-4963.webp",
      "/images/popup/edition-4/bta-4988.webp",
      "/images/popup/edition-4/bta-5006.webp",
      "/images/popup/edition-4/bta-5031.webp",
    ],
  },
  {
    slug: "popup-market",
    title: "The POPUP Market",
    tagline:
      "A premium marketplace connecting African creative businesses with high-value customers.",
    image: "/images/british/BTA_5078.jpg",
    paragraphs: [
      "The POPUP Market is a curated marketplace that gives creative businesses a premium space to showcase and sell, and gives shoppers a day of discovery and connection.",
      "Since our first Easter edition at the Lagos Marriott Hotel in 2024, the market has grown across five editions — including two at the British Council Nigeria, one as part of Creative Economy Week — bringing businesses, creatives and audiences together to shop, connect and experience the creative economy.",
    ],
    highlights: [
      "A curated line-up of creative businesses",
      "Premium venues with high-value audiences",
      "Festive and seasonal editions through the year",
      "Featured in Vanguard and supported by leading partners",
    ],
    facts: [
      { label: "Who it's for", value: "Creative brands, makers and shoppers" },
      { label: "Editions", value: "5 and counting" },
      { label: "Venues", value: "Lagos Marriott Hotel, British Council Nigeria" },
      { label: "Since", value: "2024" },
    ],
    gallery: [
      "/images/popup/edition-5/bta-3499.webp",
      "/images/popup/edition-3/bta-4831.webp",
      "/images/british/BTA_4914.jpg",
      "/images/popup/edition-2/bta-3476.webp",
    ],
  },
  {
    slug: "creative-festival",
    title: "The Creative Festival",
    tagline:
      "A vibrant celebration of African creativity, bringing together talent, culture, ideas, and community.",
    image: "/images/004.jpg",
    paragraphs: [
      "The Creative Festival celebrates African creativity in all its forms — fashion, art, music, food and craft — in one open, energetic gathering.",
      "It is a stage for emerging talent, a meeting point for culture and ideas, and a chance for the wider community to experience the creative economy up close.",
    ],
    highlights: [
      "Showcases of fashion, art, music and craft",
      "A stage for emerging creative talent",
      "Exhibitions, performances and interactive experiences",
      "Open to the whole community",
    ],
    facts: [
      { label: "Who it's for", value: "Creatives, audiences and culture lovers" },
      { label: "Format", value: "Festival — exhibitions, performances, markets" },
      { label: "Location", value: "Lagos, Nigeria" },
    ],
    gallery: ["/images/77.jpg", "/images/003.jpg", "/images/002.jpg", "/images/british/BTA_4831.jpg"],
  },
];

export const programmeHref = (slug: string) => `/initiative/programmes/${slug}`;

export const findProgramme = (slug: string) => PROGRAMMES.find((p) => p.slug === slug);
