/**
 * What the site chatbot knows.
 *
 * A guided assistant, not an AI: each topic has keywords the visitor's message
 * is matched against, a short answer, optional links, and follow-up topics
 * offered as quick replies. Edit the copy here; the widget needs no changes.
 */

import { ORIGINALS_BASE } from "@/data/originals";

export type ChatLink = { label: string; href: string };

export type ChatTopic = {
  id: string;
  /** Quick-reply label, and the question shown as the visitor's message. */
  label: string;
  keywords: string[];
  answer: string[];
  bullets?: string[];
  links?: ChatLink[];
  /** Topic ids offered as the next quick replies. */
  next?: string[];
};

export const CONTACT = {
  email: "info@kojegroup.com",
  phone: "+234 814 879 4467",
  address: "2, Oluwakemi street, Akowonjo, Lagos, Nigeria",
};

export const TOPICS: ChatTopic[] = [
  /* --------------------------------------------------------- Koje Originals */
  {
    id: "order",
    label: "How do I order an outfit?",
    keywords: ["order", "buy", "purchase", "outfit", "bespoke", "tailor", "sew", "make me", "how does it work"],
    answer: ["Ordering a bespoke outfit takes four short steps:"],
    bullets: [
      "Pick a design from our collection and tap Order",
      "Choose your fabric (each one shows its price)",
      "Send your measurements, or book a fitting",
      "We confirm the price and payment with you, then make it",
    ],
    links: [{ label: "Browse the collection", href: `${ORIGINALS_BASE}/collections` }],
    next: ["measure", "have-measurements", "payment"],
  },
  {
    id: "measure",
    label: "How do I measure myself?",
    keywords: ["measure", "measurement", "tape", "size", "sizing", "how to measure", "fit"],
    answer: [
      "Measure yourself at home. All you need is a soft tape and ten minutes. Our step-by-step guide and video show you exactly where to measure, so your outfit fits right the first time.",
    ],
    bullets: ["Written steps for every measurement", "Video guide", "Measure in cm or inches"],
    links: [{ label: "View the measuring guide", href: `${ORIGINALS_BASE}/measurements` }],
    next: ["have-measurements", "fitting", "order"],
  },
  {
    id: "have-measurements",
    label: "I already have my measurements",
    keywords: ["already have", "my measurements", "upload", "paste", "another tailor", "last tailor", "photo of"],
    answer: [
      "Great. Pick your outfit, tap Order, then choose \"Paste or upload\". Paste your measurements as text, or upload a photo or PDF from your last tailor. We check them and ask about anything missing.",
    ],
    links: [{ label: "Choose an outfit", href: `${ORIGINALS_BASE}/collections` }],
    next: ["fitting", "payment"],
  },
  {
    id: "fitting",
    label: "Can you measure me?",
    keywords: ["fitting", "measure me", "studio", "in person", "video call", "visit"],
    answer: [
      "Yes. Pick your outfit, tap Order, then choose \"Book a fitting\". We can measure you in person at our studio in Lagos, or guide you live over a video call. Pick a date that suits you and we confirm the time.",
    ],
    links: [{ label: "Choose an outfit", href: `${ORIGINALS_BASE}/collections` }],
    next: ["payment", "delivery"],
  },
  {
    id: "payment",
    label: "How do I pay?",
    keywords: ["pay", "payment", "price", "cost", "how much", "deposit", "transfer", "card"],
    answer: [
      "You don't pay on the website. After you place your order, we check your measurements and fabric, then contact you with the final price and how to pay.",
      "Prices depend on the fabric you choose. Each fabric shows its price on the outfit page.",
    ],
    next: ["delivery", "time", "order"],
  },
  {
    id: "time",
    label: "How long does it take?",
    keywords: ["how long", "when", "ready", "time", "weeks", "deadline", "urgent", "rush"],
    answer: [
      "Most outfits are ready in 1–4 weeks after payment. Bridal and ceremonial pieces can take up to 6 weeks. Each outfit page shows its own timing.",
      "Need it by a certain date? Add it in the \"Needed by\" box when you order.",
    ],
    next: ["delivery", "order"],
  },
  {
    id: "delivery",
    label: "How does delivery work?",
    keywords: ["deliver", "delivery", "ship", "shipping", "pickup", "pick up", "collect"],
    answer: ["We arrange delivery or pickup with you directly once your outfit is ready."],
    next: ["payment", "contact"],
  },
  {
    id: "account",
    label: "Do I need an account?",
    keywords: ["account", "sign up", "register", "login", "log in", "guest"],
    answer: [
      "No. You can order as a guest with your name, email and phone number. If you are signed in, we fill those in for you.",
    ],
    next: ["order"],
  },

  /* ------------------------------------------------------------ Koje Group */
  {
    id: "about",
    label: "What is Koje Group?",
    keywords: ["koje", "about", "who are you", "what do you do", "company"],
    answer: [
      "Koje Group is a creative business ecosystem across fashion, apparel manufacturing and enterprise development. Our arms are:",
    ],
    bullets: [
      "Koje Originals: bespoke Afrocentric fashion, uniforms and bulk orders",
      "Koje Essentials: ready-to-wear (coming soon)",
      "Koje Initiative: programmes for creatives and small businesses",
    ],
    links: [
      { label: "About us", href: "/about" },
      { label: "Koje Originals", href: ORIGINALS_BASE },
    ],
    next: ["uniforms", "events", "contact"],
  },
  {
    id: "uniforms",
    label: "Uniforms",
    keywords: ["uniform", "corporate", "school", "hotel", "hospital", "staff", "choir", "scrubs"],
    answer: [
      "We make uniforms for schools, companies, hotels, hospitals and churches, from 10 pieces up. Tell us what you need and we send you a quote, then a sample to approve before we make the full order.",
    ],
    links: [{ label: "Uniform quote", href: `${ORIGINALS_BASE}/uniforms` }],
    next: ["production", "contact"],
  },
  {
    id: "production",
    label: "Bulk production for brands",
    keywords: ["bulk", "production", "manufacture", "produce", "brand", "retail", "boutique", "stock", "aso-ebi", "aso ebi", "group order", "wholesale"],
    answer: [
      "We produce your designs in bulk for retail, and matching outfits for weddings, aso-ebi and events, from 10 pieces up. Send your designs or references and we reply with a quote, then a sample to approve before the full run.",
    ],
    links: [{ label: "Bulk production quote", href: `${ORIGINALS_BASE}/bulk-production` }],
    next: ["uniforms", "contact"],
  },
  {
    id: "events",
    label: "Upcoming events",
    keywords: ["event", "events", "market", "popup", "pop-up", "festival", "summit", "ticket"],
    answer: ["See what's coming up and register on our events page."],
    links: [{ label: "Upcoming events", href: "/events" }],
    next: ["vendor", "volunteer"],
  },
  {
    id: "vendor",
    label: "Become a vendor",
    keywords: ["vendor", "stall", "sell", "booth", "exhibit"],
    answer: [
      "Want a stall at the Koje POPUP Market? Create a vendor profile and apply when applications open for the next edition.",
    ],
    links: [{ label: "Vendor information", href: "/vendors" }],
    next: ["events", "contact"],
  },
  {
    id: "initiative",
    label: "Koje Initiative programmes",
    keywords: ["initiative", "programme", "program", "founders", "circle", "creative business", "support my business"],
    answer: [
      "The Koje Initiative supports creatives and small businesses through the Creative Founder's Circle, the Creative Business Summit, the POPUP Market and the Creative Festival.",
    ],
    links: [{ label: "Koje Initiative", href: "/initiative" }],
    next: ["volunteer", "partner"],
  },
  {
    id: "volunteer",
    label: "Volunteer with us",
    keywords: ["volunteer", "help out", "join the team"],
    answer: ["We'd love your help. Tell us a little about yourself and we'll be in touch."],
    links: [{ label: "Volunteer", href: "/volunteer" }],
    next: ["partner", "donate"],
  },
  {
    id: "partner",
    label: "Partner with us",
    keywords: ["partner", "sponsor", "sponsorship", "collaborate", "collaboration", "brand"],
    answer: ["Interested in partnering or sponsoring? Send us a few details and our team will reach out."],
    links: [{ label: "Partner with us", href: "/partner" }],
    next: ["donate", "contact"],
  },
  {
    id: "donate",
    label: "Make a donation",
    keywords: ["donate", "donation", "give", "support", "fund"],
    answer: ["Thank you for thinking of us. You can give to Koje generally or to a specific event."],
    links: [{ label: "Donate", href: "/donate" }],
    next: ["contact"],
  },
  {
    id: "contact",
    label: "Talk to a person",
    keywords: ["contact", "human", "person", "agent", "call", "phone", "email", "whatsapp", "talk", "speak", "address", "location"],
    answer: [`Email ${CONTACT.email}, call ${CONTACT.phone}, or chat with us on WhatsApp. We're at ${CONTACT.address}.`],
    links: [{ label: "Contact page", href: "/contact" }],
  },
];

/** Starting quick replies, by section of the site. */
export const START_TOPICS = {
  originals: ["order", "measure", "have-measurements", "uniforms", "production", "contact"],
  group: ["about", "order", "uniforms", "events", "vendor", "contact"],
  initiative: ["initiative", "events", "vendor", "volunteer", "partner", "contact"],
} as const;

export const findTopic = (id: string) => TOPICS.find((t) => t.id === id);

/** Best keyword match for free text, or undefined. Longer keyword hits weigh more. */
export function matchTopic(text: string): ChatTopic | undefined {
  const q = text.toLowerCase();
  let best: ChatTopic | undefined;
  let bestScore = 0;
  for (const t of TOPICS) {
    const score = t.keywords.reduce((s, k) => (q.includes(k) ? s + k.length : s), 0);
    if (score > bestScore) {
      best = t;
      bestScore = score;
    }
  }
  return best;
}
