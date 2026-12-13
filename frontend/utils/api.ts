// Lightweight typed client for the Koje Laravel API.

import { shrinkImage } from "./shrinkImage";

// Resolved from the environment at build time (NEXT_PUBLIC_* is inlined by Next).
//
// IMPORTANT: Next's env load order is
//   process.env > .env.$(NODE_ENV).local > .env.local > .env.$(NODE_ENV) > .env
// so a stray `.env.local` on the server would override `.env.production` and bake
// localhost into the production bundle. Never deploy `.env.local`.
const ENV_API_URL = process.env.NEXT_PUBLIC_API_URL?.trim();

// A production build must point at a real, non-local API. Failing the build is
// far better than shipping a bundle that calls localhost from users' browsers.
if (process.env.NODE_ENV === "production") {
  if (!ENV_API_URL) {
    throw new Error(
      "NEXT_PUBLIC_API_URL is not set. Set it in .env.production (e.g. https://api.koje.kojegroup.com/api) before building for production."
    );
  }
  if (/localhost|127\.0\.0\.1/i.test(ENV_API_URL)) {
    throw new Error(
      `NEXT_PUBLIC_API_URL points at "${ENV_API_URL}" in a production build. ` +
        "A stray .env.local is usually the cause — remove it from the server so .env.production is used."
    );
  }
}

// Trailing slashes are stripped so `${API_URL}${path}` never produces a double slash.
export const API_URL = (ENV_API_URL || "http://localhost:1000/api").replace(
  /\/+$/,
  ""
);

// The backend origin (API_URL without the trailing /api).
export const API_ORIGIN = API_URL.replace(/\/api\/?$/, "");

/**
 * Resolve an event/banner image path to a usable URL.
 * - Backend uploads come back as "/storage/..." → prefix with the API origin.
 * - Frontend assets like "/images/..." are served by Next → return as-is.
 * - Absolute http(s) URLs are returned unchanged.
 */
export function imageUrl(path: string | null | undefined): string {
  if (!path) return "/images/event1.jpg";
  // Uploads used to be saved as absolute URLs built from the backend's
  // APP_URL, so some rows hold "http://localhost:1000/storage/...". Re-point
  // those at the real API, or they break everywhere but the dev machine.
  const local = path.match(
    /^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?(\/storage\/.*)$/i
  );
  if (local) return `${API_ORIGIN}${local[1]}`;
  if (/^https?:\/\//i.test(path)) return path;
  if (path.startsWith("/storage") || path.startsWith("storage")) {
    return `${API_ORIGIN}/${path.replace(/^\//, "")}`;
  }
  return path;
}

const TOKEN_KEY = "koje_token";

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(TOKEN_KEY);
}

export class ApiError extends Error {
  status: number;
  errors?: Record<string, string[]>;

  constructor(message: string, status: number, errors?: Record<string, string[]>) {
    super(message);
    this.status = status;
    this.errors = errors;
  }

  /** First validation message, if any. */
  firstError(): string | undefined {
    if (!this.errors) return undefined;
    const first = Object.values(this.errors)[0];
    return first?.[0];
  }
}

type ApiOptions = {
  method?: string;
  body?: unknown;
  auth?: boolean;
  signal?: AbortSignal;
};

export async function api<T = unknown>(
  path: string,
  { method = "GET", body, auth = false, signal }: ApiOptions = {}
): Promise<T> {
  const headers: Record<string, string> = {
    Accept: "application/json",
  };

  if (body !== undefined) headers["Content-Type"] = "application/json";

  if (auth) {
    const token = getToken();
    if (token) headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    signal,
  });

  if (res.status === 204) return undefined as T;

  const data = await res.json().catch(() => ({}));

  // An authenticated call rejected by the API means the stored token is dead
  // (expired, revoked, or from a reseeded database). Drop it here so the app
  // cannot keep retrying with a credential the server will never accept.
  if (res.status === 401 && auth) {
    clearToken();
  }

  if (!res.ok) {
    // Throttled. Laravel's 429 body carries no useful message, so it would
    // otherwise surface as "Request failed" — which reads like a bug rather
    // than "wait a moment". Retry-After is in seconds.
    if (res.status === 429) {
      const retryAfter = Number(res.headers.get("Retry-After"));
      const wait =
        Number.isFinite(retryAfter) && retryAfter > 0
          ? `about ${Math.ceil(retryAfter / 60)} minute${
              retryAfter > 60 ? "s" : ""
            }`
          : "a moment";

      throw new ApiError(
        `Too many attempts. Please wait ${wait} and try again.`,
        429
      );
    }

    throw new ApiError(
      (data as { message?: string }).message ?? "Request failed",
      res.status,
      (data as { errors?: Record<string, string[]> }).errors
    );
  }

  return data as T;
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type Role = "admin" | "user";

export type User = {
  id: number;
  name: string;
  email: string;
  role: Role;
};

export type EventType = "normal" | "popup";

export type EventItem = {
  id: number;
  title: string;
  slug: string;
  /** "popup" markets take vendor registrations as well as guests. */
  event_type: EventType;
  /** Vendor sign-ups stopped by hand; guest registration is unaffected. */
  vendor_registrations_closed: boolean;
  /** Vendor sign-ups stop automatically at this local time. Null = open until the event ends. */
  vendor_registration_closes_at: string | null;
  /** The pop-up a vendor sees after signing up. Null = the vendor form's own wording. */
  vendor_success_title: string | null;
  vendor_success_body: string | null;
  /** The pop-up a guest sees after registering. Null = the registration form's own wording. */
  registration_success_title: string | null;
  registration_success_body: string | null;
  /** Pop-up market, not ended, vendor sign-ups not closed. Server-derived. */
  accepts_vendor_registrations: boolean;
  summary: string | null;
  description: string | null;
  /** "What to Expect" bullet points, editable per event in the admin. */
  expectations: string[];
  starts_at: string | null;
  ends_at: string | null;
  venue: string | null;
  address: string | null;
  banner_image: string | null;
  capacity: number | null;
  /** Sign-ups stopped by hand, regardless of the date. */
  registrations_closed: boolean;
  /** Optional moment sign-ups stop on their own. Null means no auto-close. */
  registration_closes_at: string | null;
  is_published: boolean;
  /** Whether the "Support this event" button is offered. Defaults to true. */
  donations_enabled: boolean;
  /** Whether the "Volunteer" button is offered. Defaults to false. */
  volunteers_enabled: boolean;
  /**
   * Whether the per-event feedback form accepts responses. Stored per
   * (event, form) rather than as a column, so new forms cost no migration.
   */
  feedback_enabled: boolean;
  /**
   * Receiving accounts resolved by the backend (event-scoped, else global).
   * Only present on the single-event endpoint, and only when donations are on.
   * An empty/absent list means there is nowhere to send money — hide the button.
   */
  donation_accounts?: DonationAccount[];
  registrations_count?: number;
  /** Pop-up markets: what every selected vendor pays (NGN). Null = free. */
  vendor_fee?: number | null;
  /** Admin lists: vendor sign-ups for a pop-up market. */
  popup_vendor_applications_count?: number;
  /** Admin event list only: vendors picked for this market, and those who have paid. */
  selected_vendors_count?: number;
  paid_vendors_count?: number;
  is_full: boolean;
  /** Past its end time (or start, when no end is set). Derived server-side. */
  has_ended: boolean;
  /**
   * The single answer to "can someone sign up right now?" — closed by hand,
   * past the closing time, or the event already happened. Trust this rather
   * than recomputing the rules client-side; the API enforces the same check.
   */
  accepts_registrations: boolean;
  /** Why sign-ups are closed: "ended" | "closed", or null when open. */
  registration_closed_reason: "ended" | "closed" | null;

  /** Vendor settings. Safe to publish — the public vendors page needs them. */
  vendor_applications_enabled?: boolean;
  vendor_applications_open_at?: string | null;
  vendor_applications_close_at?: string | null;
  vendor_capacity?: number | null;
  vendor_payment_window_days?: number;
  accepts_vendor_applications?: boolean;

  /**
   * ADMIN ONLY — absent from the public event payload.
   *
   * These unlock for a vendor once their fee is confirmed, so publishing them
   * on the public endpoint would route straight past the backend gate.
   */
  vendor_guide?: string | null;
  vendor_marketing_copy?: string | null;
  agreement_body?: string | null;
  agreement_version?: string | null;

  created_at: string | null;
};

export type DonationAccount = {
  id: number;
  event_id: number | null;
  currency: string;
  bank_name: string;
  account_name: string;
  account_number: string;
  /** SWIFT/IBAN/routing — needed for USD, usually blank for NGN. */
  extra_details: string | null;
  instructions: string | null;
  is_active: boolean;
  sort_order: number;
};

export type EventDonation = {
  id: number;
  event_id: number;
  name: string;
  email: string;
  phone: string | null;
  /** Self-reported by the donor — NOT a verified payment. */
  pledged_amount: string | null;
  currency: string | null;
  reference: string | null;
  message: string | null;
  status: "pledged" | "confirmed" | "void";
  created_at: string | null;
  event?: EventItem;
  account?: DonationAccount;
};

export type Registration = {
  id: number;
  event_id: number;
  name: string;
  email: string;
  phone: string | null;
  notes: string | null;
  confirmation_email_sent_at: string | null;
  followup_email_sent_at: string | null;
  created_at: string | null;
  event?: EventItem;
  /** Every answer from the registration form (admin lists only). */
  answers?: FormAnswer[];
};

export type NewsletterSubscriber = {
  id: number;
  email: string;
  unsubscribed_at: string | null;
  created_at: string | null;
};

export type ContactMessage = {
  id: number;
  name: string;
  email: string;
  subject: string | null;
  message: string;
  read_at: string | null;
  created_at: string | null;
};

export type MediaAsset = {
  id: number;
  path: string;
  original_name: string | null;
  mime: string | null;
  size: number | null;
  url: string;
  absolute_url: string;
  created_at: string | null;
};

export type ScheduleTouchType =
  | "reminder_week"
  | "reminder_day"
  | "day_of"
  | "thank_you";

export type EmailScheduleSetting = {
  id?: number;
  type: ScheduleTouchType;
  enabled: boolean;
  offset_days: number;
  offset_direction: "before" | "after";
  time_of_day: string; // "HH:MM" or "HH:MM:SS"
};

export type EventScheduleTouch = {
  type: ScheduleTouchType;
  is_override: boolean;
  enabled: boolean;
  offset_days: number;
  offset_direction: "before" | "after";
  time_of_day: string;
  summary: string;
  fires_at: string | null;
};

export type CampaignStatus =
  | "draft"
  | "scheduled"
  | "queued"
  | "sending"
  | "sent"
  | "failed";

export type Recurrence = "none" | "daily" | "weekly" | "monthly";

export type CampaignRunStatus = "queued" | "sending" | "sent" | "failed";

/** One send attempt. A recurring campaign has one run per cycle. */
export type CampaignRun = {
  id: number;
  campaign_id: number;
  status: CampaignRunStatus;
  scheduled_for: string | null;
  recipient_count: number;
  sent_count: number;
  failed_count: number;
  started_at: string | null;
  sent_at: string | null;
  created_at: string | null;
};

export type TriggerType = "event_registration" | "newsletter_signup";

export type CampaignTrigger = {
  id: number;
  campaign_id: number;
  type: TriggerType;
  event_id: number | null;
  offset_days: number;
  offset_direction: "before" | "after";
  time_of_day: string;
  enabled: boolean;
  event?: { id: number; title: string; slug: string } | null;
};

/**
 * Who a campaign goes to.
 *
 * `past_volunteers` and `past_donors` are standing retargeting lists — everyone
 * who has ever volunteered or given, across all events — built server-side from
 * supporter records. Mirrors Campaign::AUDIENCE_* on the backend.
 */
export type CampaignAudience =
  | "newsletter"
  | "uploaded"
  | "past_volunteers"
  | "past_donors";

/** Human-readable audience names, shared by every admin screen. */
export const CAMPAIGN_AUDIENCE_LABELS: Record<CampaignAudience, string> = {
  newsletter: "All newsletter subscribers",
  past_volunteers: "Past volunteers",
  past_donors: "Past donors",
  uploaded: "Uploaded list",
};

export type Campaign = {
  id: number;
  subject: string;
  body: string;
  audience: CampaignAudience;
  status: CampaignStatus;
  /** Set when the campaign is queued to go out automatically at a future time. */
  scheduled_at: string | null;
  recurrence: Recurrence;
  recurrence_time: string | null;
  recurrence_weekday: number | null;
  recurrence_day_of_month: number | null;
  recurrence_ends_at: string | null;
  max_runs: number | null;
  runs_count: number;
  is_paused: boolean;
  recipient_count: number;
  sent_count: number;
  failed_count: number;
  sent_at: string | null;
  created_by: number | null;
  created_at: string | null;
  recipients_count?: number;
  triggers?: CampaignTrigger[];
};

export type Paginated<T> = {
  data: T[];
  links: { first: string; last: string; prev: string | null; next: string | null };
  meta: {
    current_page: number;
    last_page: number;
    total: number;
    per_page: number;
  };
};

// ---------------------------------------------------------------------------
// Endpoint helpers
// ---------------------------------------------------------------------------

/* ---------------------------------------------------------------------------
 * Admin-editable forms (the "Google Forms" layer)
 *
 * Mirrors backend/routes/api.php. A field's `slug` and an option's `value` are
 * the keys answers are stored under and are immutable server-side; labels are
 * freely editable.
 * ------------------------------------------------------------------------- */

export type FormFieldType =
  | "text"
  | "textarea"
  | "email"
  | "tel"
  | "number"
  | "date"
  | "select"
  | "radio"
  | "checkbox"
  /** A picker of published events, populated by the renderer. */
  | "event"
  /** A file upload; the answer is the token from forms.uploadFile. */
  | "file";

/** What a file question accepts. */
export type FileAccept = "images" | "documents" | "both";

export type FormFieldOption = {
  id: number;
  value: string;
  label: string;
  position: number;
  is_active: boolean;
};

export type FormFieldDef = {
  id: number;
  slug: string;
  label: string;
  help_text: string | null;
  placeholder: string | null;
  type: FormFieldType;
  /** Which wizard step this question appears on. */
  step: number;
  position: number;
  is_required: boolean;
  /** Renders an "Other" choice with a free-text box beside it. */
  allows_other: boolean;
  /** System questions cannot be deleted and keep their type. */
  is_system: boolean;
  maps_to: string | null;
  /** File questions only: which kinds of file are allowed. */
  accept?: FileAccept | null;
  options: FormFieldOption[];
};

export type FormDefinition = {
  id: number;
  key: string;
  /** Set on an event's own copy: the default form it was copied from. */
  base_key?: string | null;
  /** The event an event's own copy belongs to. */
  event?: { id: number; slug: string; title: string } | null;
  title: string;
  description: string | null;
  success_title: string;
  success_body: string | null;
  fields: FormFieldDef[];
};

export type FormAnswer = {
  field_slug: string;
  field_label: string;
  field_type: FormFieldType;
  value: string | null;
  values: string[] | null;
  other_value: string | null;
  /** Option values already resolved to labels — use this for display. */
  display: string;
  /** File answers: the file's name and a signed link (valid for an hour). */
  file?: { name: string; size: number; url: string; download_url: string } | null;
};

export type FormSubmission = {
  id: number;
  form_key?: string;
  event_id: number | null;
  donation_id: number | null;
  full_name: string | null;
  email: string | null;
  status: "pending" | "accepted" | "declined";
  created_at: string | null;
  event?: EventItem | null;
  answers?: FormAnswer[];
};

/** Answers are keyed by field slug; "<slug>_other" carries free text. */
export type FormAnswerPayload = Record<
  string,
  string | string[] | number | null | undefined
>;

/**
 * What the builder sends when saving a question.
 *
 * `slug` is absent by design — the server derives it from the label on create
 * and never changes it afterwards, because stored answers reference it.
 * Options carry an `id` when they already exist; omitting one creates it, and
 * leaving one out of the list retires it rather than deleting it.
 */
export type FormFieldPayload = {
  label: string;
  help_text?: string | null;
  placeholder?: string | null;
  type: FormFieldType;
  step: number;
  is_required: boolean;
  allows_other: boolean;
  accept?: FileAccept | null;
  options?: { id?: number; label: string; is_active?: boolean }[];
};

/** Forms an event can replace with its own copy (guest + vendor registration). */
export type PerEventFormKind = "event_registration" | "popup_vendor";

export const forms = {
  show: (key: string) => api<{ data: FormDefinition }>(`/forms/${key}`),
  /**
   * Upload a file for a "File upload" question. Submit the returned token as
   * that question's answer.
   */
  uploadFile: async (fieldId: number, file: File) => {
    const fd = new FormData();
    fd.append("field_id", String(fieldId));
    fd.append("file", file);
    const res = await fetch(`${API_URL}/form-uploads`, {
      method: "POST",
      headers: { Accept: "application/json" },
      body: fd,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new ApiError(
        (data as { message?: string }).message ?? "Upload failed",
        res.status,
        (data as { errors?: Record<string, string[]> }).errors
      );
    }
    return data as { data: { token: string; name: string; size: number } };
  },
  /**
   * The form one event uses: its own copy if the admin built one, else the
   * default. Submit to the returned `key`.
   */
  showForEvent: (eventSlug: string, kind: PerEventFormKind) =>
    api<{ data: FormDefinition }>(`/events/${eventSlug}/forms/${kind}`),
  submit: (key: string, answers: FormAnswerPayload) =>
    api<{ data: FormSubmission }>(`/forms/${key}/submit`, {
      method: "POST",
      body: answers,
    }),
  /**
   * Submit a form against one event. The backend takes the event from the URL
   * and ignores any event answer, so a response cannot be recorded against a
   * different event than the page it was filled in on.
   */
  submitForEvent: (
    eventSlug: string,
    key: string,
    answers: FormAnswerPayload
  ) =>
    api<{ data: FormSubmission }>(
      `/events/${eventSlug}/forms/${key}/submit`,
      { method: "POST", body: answers }
    ),
};

export const auth = {
  login: (email: string, password: string) =>
    api<{ user: User; token: string }>("/login", {
      method: "POST",
      body: { email, password },
    }),
  register: (payload: {
    name: string;
    email: string;
    password: string;
    password_confirmation: string;
  }) =>
    api<{ user: User; token: string }>("/register", {
      method: "POST",
      body: payload,
    }),
  me: () => api<User>("/me", { auth: true }),
  logout: () => api("/logout", { method: "POST", auth: true }),
};

export const events = {
  list: (params?: { upcoming?: boolean; past?: boolean; page?: number }) => {
    const q = new URLSearchParams();
    if (params?.upcoming) q.set("upcoming", "1");
    if (params?.past) q.set("past", "1");
    if (params?.page) q.set("page", String(params.page));
    const qs = q.toString();
    return api<Paginated<EventItem>>(`/events${qs ? `?${qs}` : ""}`);
  },
  show: (slug: string) => api<{ data: EventItem }>(`/events/${slug}`),
  /**
   * Register a guest. The payload is the answers to the admin-editable
   * "event_registration" form, keyed by field slug (name, email, ...).
   */
  register: (slug: string, payload: FormAnswerPayload) =>
    api<{ data: Registration }>(`/events/${slug}/register`, {
      method: "POST",
      body: payload,
    }),
  /**
   * Pop-up vendor payment page. Only a brand name + email pair on the event's
   * current selected-vendor list gets a checkout URL, for that vendor's fee.
   */
  vendorPay: (slug: string, payload: { brand_name: string; email: string }) =>
    api<{
      data:
        | { status: "redirect"; authorization_url: string; reference: string }
        | { status: "already_paid" | "free"; brand_name: string };
    }>(`/events/${slug}/vendor-payment`, { method: "POST", body: payload }),
  /** What happened to a vendor payment — answered by the provider, not the browser. */
  vendorPayVerify: (slug: string, reference: string) =>
    api<{
      data: {
        status: string;
        paid: boolean;
        amount: number;
        currency: string;
        brand_name: string;
      };
    }>(`/events/${slug}/vendor-payment/verify`, {
      method: "POST",
      body: { reference },
    }),
  /** Record a pledged donation. No payment is taken — see the backend controller. */
  donate: (
    slug: string,
    payload: {
      name?: string;
      email?: string;
      phone?: string;
      pledged_amount?: number;
      currency?: string;
      donation_account_id?: number;
      reference?: string;
      message?: string;
    }
  ) =>
    api<{ data: EventDonation }>(`/events/${slug}/donate`, {
      method: "POST",
      body: payload,
    }),
  /**
   * The same pledge, but to Koje Group itself rather than one edition — the
   * created row carries no event. Mirrors POST /donate on the backend.
   */
  /** Start a card/transfer donation. Returns where to send the donor. */
  donatePay: (payload: {
    name?: string;
    email?: string;
    phone?: string;
    amount: number;
    currency: string;
    message?: string;
    /** Absent means a gift to Koje Group rather than one edition. */
    event_slug?: string;
  }) =>
    api<{ data: { authorization_url: string; reference: string } }>("/donate/pay", {
      method: "POST",
      body: payload,
    }),
  /**
   * What happened to a donation payment.
   *
   * The answer comes from the provider, not from the browser — landing on the
   * callback page proves nothing, which is why this exists rather than the
   * page marking itself paid.
   */
  donateVerify: (reference: string) =>
    api<{
      data: {
        status: string;
        paid: boolean;
        amount: number;
        currency: string;
      };
    }>("/donate/verify", { method: "POST", body: { reference } }),
  donateGeneral: (payload: {
    name?: string;
    email?: string;
    phone?: string;
    pledged_amount?: number;
    currency?: string;
    donation_account_id?: number;
    reference?: string;
    message?: string;
  }) =>
    api<{ data: EventDonation }>("/donate", {
      method: "POST",
      body: payload,
    }),
  /** Accounts a general gift can be sent to. Mirrors GET /donation-accounts. */
  /**
   * Accounts a general gift can be transferred to, plus whether the site can
   * take the payment itself. The two are independent: paying by card needs no
   * bank account, so the meta has to come from the server rather than being
   * guessed from an empty list.
   */
  donationAccounts: () =>
    api<{
      data: DonationAccount[];
      meta?: { gateway_enabled: boolean; gateway_currency: string };
    }>("/donation-accounts"),
  /**
   * Volunteer for one event. The questions come from the volunteer form
   * definition, so the payload is whatever that form asks for — the event is
   * pinned by the URL, not by an answer.
   */
  volunteer: (slug: string, payload: FormAnswerPayload) =>
    api<{ data: FormSubmission }>(`/events/${slug}/volunteer`, {
      method: "POST",
      body: payload,
    }),
};

/**
 * Turn a signed invite link into an account. The query string carries the
 * signature, which is what authenticates the request — it must be passed through
 * exactly as received.
 */
export const claimSupporterAccount = (
  query: string,
  payload: { name: string; password: string; password_confirmation: string }
) =>
  api<{ user: User; token: string; linked: Record<string, number> }>(
    `/supporters/claim?${query}`,
    { method: "POST", body: payload }
  );

/** A vendor selected (or once selected) for a pop-up market. */
export type PopupVendor = {
  id: number;
  form_submission_id: number | null;
  brand_name: string;
  contact_name: string | null;
  email: string;
  phone: string | null;
  /** Naira this vendor pays. Set when selected, editable after. Null/0 = free. */
  fee: number | null;
  is_selected: boolean;
  selected_at: string | null;
  paid_at: string | null;
  amount_paid: number | null;
  /** What they pay now — the event's vendor fee. */
  amount_due: number;
};

/** One vendor-form response, with the selection it led to (if any). */
export type PopupVendorApplication = FormSubmission & {
  brand_name: string | null;
  vendor: PopupVendor | null;
};

export const admin = {
  popupVendors: {
    list: (slug: string) =>
      api<{
        data: {
          applications: PopupVendorApplication[];
          vendors: PopupVendor[];
        };
      }>(`/admin/events/${slug}/popup-vendors`, { auth: true }),
    /** Select from a registration (form_submission_id) or add by hand. */
    select: (
      slug: string,
      payload:
        | { form_submission_id: number; fee?: number | null }
        | {
            brand_name: string;
            email: string;
            contact_name?: string;
            phone?: string;
            fee?: number | null;
          }
    ) =>
      api<{ data: PopupVendor }>(`/admin/events/${slug}/popup-vendors`, {
        method: "POST",
        body: payload,
        auth: true,
      }),
    update: (
      id: number,
      payload: Partial<
        Pick<
          PopupVendor,
          | "is_selected"
          | "brand_name"
          | "email"
          | "contact_name"
          | "phone"
          | "fee"
        >
      >
    ) =>
      api<{ data: PopupVendor }>(`/admin/popup-vendors/${id}`, {
        method: "PATCH",
        body: payload,
        auth: true,
      }),
    remove: (id: number) =>
      api(`/admin/popup-vendors/${id}`, { method: "DELETE", auth: true }),
  },
  events: {
    /** `type: "popup"` lists only pop-up markets; `active` only events not yet ended. */
    list: (page = 1, type?: EventType, active = false) =>
      api<Paginated<EventItem>>(
        `/admin/events?page=${page}${type ? `&type=${type}` : ""}${active ? "&active=1" : ""}`,
        { auth: true }
      ),
    show: (slug: string) =>
      api<{ data: EventItem }>(`/admin/events/${slug}`, { auth: true }),
    create: (payload: Partial<EventItem>) =>
      api<{ data: EventItem }>("/admin/events", {
        method: "POST",
        body: payload,
        auth: true,
      }),
    update: (slug: string, payload: Partial<EventItem>) =>
      api<{ data: EventItem }>(`/admin/events/${slug}`, {
        method: "PUT",
        body: payload,
        auth: true,
      }),
    remove: (slug: string) =>
      api(`/admin/events/${slug}`, { method: "DELETE", auth: true }),
  },
  donationAccounts: {
    list: (eventId?: number) =>
      api<{ data: DonationAccount[] }>(
        `/admin/donation-accounts${eventId ? `?event_id=${eventId}` : ""}`,
        { auth: true }
      ),
    create: (payload: Partial<DonationAccount>) =>
      api<{ data: DonationAccount }>("/admin/donation-accounts", {
        method: "POST",
        body: payload,
        auth: true,
      }),
    update: (id: number, payload: Partial<DonationAccount>) =>
      api<{ data: DonationAccount }>(`/admin/donation-accounts/${id}`, {
        method: "PUT",
        body: payload,
        auth: true,
      }),
    remove: (id: number) =>
      api(`/admin/donation-accounts/${id}`, { method: "DELETE", auth: true }),
  },
  donations: {
    list: (page = 1, status?: string) =>
      api<Paginated<EventDonation>>(
        `/admin/donations?page=${page}${status ? `&status=${status}` : ""}`,
        { auth: true }
      ),
    forEvent: (slug: string, page = 1) =>
      api<Paginated<EventDonation>>(
        `/admin/events/${slug}/donations?page=${page}`,
        { auth: true }
      ),
    /** Totals grouped by currency — never one combined figure. */
    summary: () =>
      api<{
        data: { currency: string; status: string; count: number; total: number }[];
      }>("/admin/donations/summary", { auth: true }),
    setStatus: (id: number, status: EventDonation["status"]) =>
      api<{ data: EventDonation }>(`/admin/donations/${id}`, {
        method: "PATCH",
        body: { status },
        auth: true,
      }),
    remove: (id: number) =>
      api(`/admin/donations/${id}`, { method: "DELETE", auth: true }),
  },
  /** The form builder: questions and options, editable like a Google Form. */
  forms: {
    list: () => api<{ data: FormDefinition[] }>("/admin/forms", { auth: true }),
    /** Which guest/vendor forms an event uses — its own copy or the default. */
    forEvent: (slug: string) =>
      api<{
        data: {
          kind: PerEventFormKind;
          customised: boolean;
          form: FormDefinition | null;
          responses: number;
        }[];
      }>(`/admin/events/${slug}/forms`, { auth: true }),
    /** Give the event its own copy of a form, starting from the default. */
    customiseForEvent: (
      slug: string,
      kind: PerEventFormKind,
      /** Questions composed before the event existed; omitted = copy the default. */
      fields?: unknown[]
    ) =>
      api<{ data: FormDefinition }>(`/admin/events/${slug}/forms/${kind}`, {
        method: "POST",
        body: fields ? { fields } : undefined,
        auth: true,
      }),
    /** Drop the event's copy (only while it has no responses). */
    resetForEvent: (slug: string, kind: PerEventFormKind) =>
      api<{ message: string }>(`/admin/events/${slug}/forms/${kind}`, {
        method: "DELETE",
        auth: true,
      }),
    show: (key: string) =>
      api<{ data: FormDefinition }>(`/admin/forms/${key}`, { auth: true }),
    update: (
      key: string,
      payload: Pick<
        FormDefinition,
        "title" | "description" | "success_title" | "success_body"
      >
    ) =>
      api<{ data: FormDefinition }>(`/admin/forms/${key}`, {
        method: "PUT",
        body: payload,
        auth: true,
      }),
    createField: (key: string, payload: FormFieldPayload) =>
      api<{ data: FormFieldDef }>(`/admin/forms/${key}/fields`, {
        method: "POST",
        body: payload,
        auth: true,
      }),
    updateField: (id: number, payload: FormFieldPayload) =>
      api<{ data: FormFieldDef }>(`/admin/form-fields/${id}`, {
        method: "PUT",
        body: payload,
        auth: true,
      }),
    deleteField: (id: number) =>
      api(`/admin/form-fields/${id}`, { method: "DELETE", auth: true }),
    /** The whole ordering at once, so a reorder cannot half-apply. */
    reorder: (
      key: string,
      fields: { id: number; step: number; position: number }[]
    ) =>
      api<{ data: FormFieldDef[] }>(`/admin/forms/${key}/fields/reorder`, {
        method: "PUT",
        body: { fields },
        auth: true,
      }),
  },

  /** Responses to those forms. */
  submissions: {
    list: (
      key: string,
      params?: { page?: number; status?: string; event_id?: number; search?: string }
    ) => {
      const q = new URLSearchParams();
      if (params?.page) q.set("page", String(params.page));
      if (params?.status) q.set("status", params.status);
      if (params?.event_id) q.set("event_id", String(params.event_id));
      if (params?.search) q.set("search", params.search);
      const qs = q.toString();
      return api<Paginated<FormSubmission>>(
        `/admin/forms/${key}/submissions${qs ? `?${qs}` : ""}`,
        { auth: true }
      );
    },
    show: (id: number) =>
      api<{ data: FormSubmission }>(`/admin/form-submissions/${id}`, {
        auth: true,
      }),
    setStatus: (id: number, status: FormSubmission["status"]) =>
      api<{ data: FormSubmission }>(`/admin/form-submissions/${id}`, {
        method: "PATCH",
        body: { status },
        auth: true,
      }),
    remove: (id: number) =>
      api(`/admin/form-submissions/${id}`, { method: "DELETE", auth: true }),
  },

  /** Upload an image (multipart) and get back its stored path + URL. */
  uploadImage: async (
    file: File
  ): Promise<{ path: string; url: string; absolute_url: string }> => {
    const fd = new FormData();
    fd.append("image", await shrinkImage(file));
    const token = getToken();
    // Give up after 2 minutes so a dropped connection doesn't leave the
    // button on "Uploading…" forever.
    let res: Response;
    try {
      res = await fetch(`${API_URL}/admin/uploads/image`, {
        method: "POST",
        headers: {
          Accept: "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: fd,
        signal: AbortSignal.timeout(120_000),
      });
    } catch (err) {
      throw new ApiError(
        err instanceof DOMException && err.name === "TimeoutError"
          ? "The upload took too long. Check your connection or try a smaller image."
          : "Could not reach the server. Check your connection and try again.",
        0
      );
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new ApiError(
        (data as { message?: string }).message ?? "Upload failed",
        res.status,
        (data as { errors?: Record<string, string[]> }).errors
      );
    }
    return data as { path: string; url: string; absolute_url: string };
  },
  /** Footer newsletter sign-ups. */
  newsletterSubscribers: (page = 1) =>
    api<Paginated<NewsletterSubscriber>>(
      `/admin/newsletter-subscribers?page=${page}`,
      { auth: true }
    ),
  /** Messages sent through the contact page. */
  contactMessages: (page = 1) =>
    api<Paginated<ContactMessage>>(`/admin/contact-messages?page=${page}`, {
      auth: true,
    }),
  registrations: {
    forEvent: (slug: string, page = 1) =>
      api<Paginated<Registration>>(
        `/admin/events/${slug}/registrations?page=${page}`,
        { auth: true }
      ),
    all: (page = 1) =>
      api<Paginated<Registration>>(`/admin/registrations?page=${page}`, {
        auth: true,
      }),
    remove: (id: number) =>
      api(`/admin/registrations/${id}`, { method: "DELETE", auth: true }),
  },
  /** Global default follow-up schedule (one config per touch). */
  emailSchedule: {
    get: () =>
      api<{ data: EmailScheduleSetting[] }>("/admin/email-schedule", {
        auth: true,
      }),
    update: (settings: EmailScheduleSetting[]) =>
      api<{ data: EmailScheduleSetting[] }>("/admin/email-schedule", {
        method: "PUT",
        body: { settings },
        auth: true,
      }),
  },
  /** Per-event follow-up schedule overrides. */
  eventSchedule: {
    get: (slug: string) =>
      api<{ data: EventScheduleTouch[] }>(`/admin/events/${slug}/schedule`, {
        auth: true,
      }),
    update: (
      slug: string,
      overrides: Array<
        | { type: ScheduleTouchType; use_override: false }
        | {
            type: ScheduleTouchType;
            use_override: true;
            enabled: boolean;
            offset_days: number;
            offset_direction: "before" | "after";
            time_of_day: string;
          }
      >
    ) =>
      api<{ data: EventScheduleTouch[] }>(`/admin/events/${slug}/schedule`, {
        method: "PUT",
        body: { overrides },
        auth: true,
      }),
  },
  /** Reusable media library for the campaign editor. */
  media: {
    list: () => api<{ data: MediaAsset[] }>("/admin/media", { auth: true }),
    remove: (id: number) =>
      api(`/admin/media/${id}`, { method: "DELETE", auth: true }),
    upload: async (file: File): Promise<MediaAsset> => {
      const fd = new FormData();
      fd.append("image", file);
      const token = getToken();
      const res = await fetch(`${API_URL}/admin/media`, {
        method: "POST",
        headers: {
          Accept: "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: fd,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new ApiError(
          (data as { message?: string }).message ?? "Upload failed",
          res.status,
          (data as { errors?: Record<string, string[]> }).errors
        );
      }
      return (data as { data: MediaAsset }).data;
    },
  },
  /** Broadcast email campaigns. */
  campaigns: {
    list: (page = 1) =>
      api<Paginated<Campaign>>(`/admin/campaigns?page=${page}`, { auth: true }),
    /** Render subject+body inside the branded shell; returns full email HTML. */
    preview: async (subject: string, body: string): Promise<string> => {
      const token = getToken();
      const res = await fetch(`${API_URL}/admin/campaigns/preview`, {
        method: "POST",
        headers: {
          Accept: "text/html",
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ subject, body }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new ApiError(
          (data as { message?: string }).message ?? "Preview failed",
          res.status,
          (data as { errors?: Record<string, string[]> }).errors
        );
      }
      return res.text();
    },
    show: (id: number) =>
      api<{
        data: Campaign;
        runs: CampaignRun[];
        recurrence_summary: string;
      }>(`/admin/campaigns/${id}`, { auth: true }),
    /** Set or clear the cadence. `recurrence: "none"` returns it to one-shot. */
    setRecurrence: (
      id: number,
      payload: {
        recurrence: Recurrence;
        recurrence_time?: string | null;
        recurrence_weekday?: number | null;
        recurrence_day_of_month?: number | null;
        recurrence_ends_at?: string | null;
        max_runs?: number | null;
      }
    ) =>
      api<{ data: Campaign; recurrence_summary: string }>(
        `/admin/campaigns/${id}/recurrence`,
        { method: "PUT", body: payload, auth: true }
      ),
    /** Pause or resume a recurring campaign without losing its history. */
    setPaused: (id: number, isPaused: boolean) =>
      api<{ data: Campaign }>(`/admin/campaigns/${id}/pause`, {
        method: "PUT",
        body: { is_paused: isPaused },
        auth: true,
      }),
    triggers: {
      create: (
        campaignId: number,
        payload: {
          type: TriggerType;
          event_id?: number | null;
          offset_days?: number;
          offset_direction?: "before" | "after";
          time_of_day?: string;
        }
      ) =>
        api<{ data: CampaignTrigger }>(
          `/admin/campaigns/${campaignId}/triggers`,
          { method: "POST", body: payload, auth: true }
        ),
      remove: (campaignId: number, triggerId: number) =>
        api(`/admin/campaigns/${campaignId}/triggers/${triggerId}`, {
          method: "DELETE",
          auth: true,
        }),
    },
    create: (payload: {
      subject: string;
      body: string;
      audience: CampaignAudience;
      /** ISO string; omit to leave the campaign as a manual-send draft. */
      scheduled_at?: string | null;
    }) =>
      api<{ data: Campaign }>("/admin/campaigns", {
        method: "POST",
        body: payload,
        auth: true,
      }),
    /**
     * Set the automatic send time, or pass null to clear it and return the
     * campaign to a manual-send draft.
     */
    schedule: (id: number, scheduledAt: string | null) =>
      api<{ data: Campaign }>(`/admin/campaigns/${id}/schedule`, {
        method: "PUT",
        body: { scheduled_at: scheduledAt },
        auth: true,
      }),
    update: (id: number, payload: { subject?: string; body?: string }) =>
      api<{ data: Campaign }>(`/admin/campaigns/${id}`, {
        method: "PUT",
        body: payload,
        auth: true,
      }),
    send: (id: number) =>
      api<{ data: Campaign; message: string }>(`/admin/campaigns/${id}/send`, {
        method: "POST",
        auth: true,
      }),
    remove: (id: number) =>
      api(`/admin/campaigns/${id}`, { method: "DELETE", auth: true }),
    /** Upload a recipient list (.csv/.xlsx/.xls) for an "uploaded" campaign. */
    uploadRecipients: async (
      id: number,
      file: File
    ): Promise<{ data: Campaign; imported: number; skipped: number }> => {
      const fd = new FormData();
      fd.append("file", file);
      const token = getToken();
      const res = await fetch(`${API_URL}/admin/campaigns/${id}/recipients`, {
        method: "POST",
        headers: {
          Accept: "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: fd,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new ApiError(
          (data as { message?: string }).message ?? "Upload failed",
          res.status,
          (data as { errors?: Record<string, string[]> }).errors
        );
      }
      return data as { data: Campaign; imported: number; skipped: number };
    },
  },
};

/* ------------------------------------------------------------------ vendors */

/**
 * Where an application sits in its lifecycle.
 *
 * Mirrors VendorApplication::STATUSES on the backend. Keep the two in step —
 * the state machine is the authority, this is only a view of it.
 */
export type VendorApplicationStatus =
  | "draft"
  | "submitted"
  | "under_review"
  | "accepted"
  | "awaiting_payment"
  | "paid"
  | "confirmed"
  | "waitlisted"
  | "rejected"
  | "expired"
  | "withdrawn"
  | "cancelled";

export type VendorProfilePhoto = {
  id: number;
  path: string;
  caption: string | null;
  kind: "product" | "business" | "stall";
  position: number;
};

/**
 * A business. Permanent, and reused for every edition — which is what makes
 * re-applying a matter of confirming details rather than retyping them.
 */
export type VendorProfile = {
  id: number;
  slug: string;
  business_name: string;
  contact_name: string;
  email: string;
  phone: string | null;
  location: string | null;
  category: string | null;
  description: string | null;
  years_in_operation: number | null;
  employee_count: number | null;
  registration_status: string | null;
  website: string | null;
  instagram: string | null;
  tiktok: string | null;
  facebook: string | null;
  x_handle: string | null;
  logo_path: string | null;
  is_public: boolean;
  created_at: string | null;
  photos?: VendorProfilePhoto[];
  applications?: VendorApplication[];

  /** Admin-only fields. Absent from the vendor-facing payload by design. */
  internal_notes?: string | null;
  is_preferred?: boolean;
  applications_count?: number;
};

export type VendorStallType = {
  id: number;
  event_id: number;
  name: string;
  description: string | null;
  amount: string;
  currency: string;
  position: number;
  is_active: boolean;
  has_room: boolean;
  /** Admin-only: exact scarcity is not published to vendors. */
  capacity?: number | null;
  occupied_count?: number;
  remaining?: number | null;
};

export type VendorApplicationEvent = {
  id: number;
  from_status: VendorApplicationStatus | null;
  to_status: VendorApplicationStatus;
  actor_type: "admin" | "vendor" | "system";
  actor_name?: string | null;
  note: string | null;
  created_at: string | null;
};

export type VendorApplication = {
  id: number;
  event_id: number;
  vendor_profile_id: number;
  status: VendorApplicationStatus;
  /** The effective fee — an override where one exists, the snapshot otherwise. */
  fee: string | null;
  fee_currency: string | null;
  fee_note: string | null;
  payment_due_at: string | null;
  is_payment_overdue: boolean;
  stall_number: string | null;
  agreement_version: string | null;
  agreement_accepted_at: string | null;
  is_returning: boolean;
  is_editable: boolean;
  submitted_at: string | null;
  decided_at: string | null;
  created_at: string | null;
  event?: EventItem;
  profile?: VendorProfile;
  requested_stall_type?: VendorStallType;
  assigned_stall_type?: VendorStallType;
  submission?: FormSubmission;

  /** Admin-only. Never present in the vendor-facing payload. */
  fee_amount?: string | null;
  fee_override_amount?: string | null;
  admin_notes?: string | null;
  transitions?: VendorApplicationEvent[];
};

export type VendorInfo = {
  event: { id: number; slug: string; title: string; starts_at: string | null };
  accepts_applications: boolean;
  closed_reason: "disabled" | "ended" | "not_open" | "closed" | null;
  opens_at: string | null;
  closes_at: string | null;
  stall_types: VendorStallType[];
};

/** What a prospective vendor can see before they have an account. */
export const vendorInfo = (eventSlug: string) =>
  api<{ data: VendorInfo }>(`/events/${eventSlug}/vendor-info`);

export const vendor = {
  profiles: {
    list: () =>
      api<{ data: VendorProfile[] }>("/vendor/profiles", { auth: true }),
    show: (slug: string) =>
      api<{ data: VendorProfile }>(`/vendor/profiles/${slug}`, { auth: true }),
    create: (payload: Partial<VendorProfile>) =>
      api<{ data: VendorProfile }>("/vendor/profiles", {
        method: "POST",
        body: payload,
        auth: true,
      }),
    update: (slug: string, payload: Partial<VendorProfile>) =>
      api<{ data: VendorProfile }>(`/vendor/profiles/${slug}`, {
        method: "PUT",
        body: payload,
        auth: true,
      }),
    addPhoto: (
      slug: string,
      payload: { path: string; caption?: string; kind?: string }
    ) =>
      api<VendorProfilePhoto>(`/vendor/profiles/${slug}/photos`, {
        method: "POST",
        body: payload,
        auth: true,
      }),
    removePhoto: (id: number) =>
      api(`/vendor/profile-photos/${id}`, { method: "DELETE", auth: true }),
  },

  applications: {
    /** Every application this account has made — the history view. */
    list: () =>
      api<{ data: VendorApplication[] }>("/vendor/applications", { auth: true }),
    show: (id: number) =>
      api<{ data: VendorApplication }>(`/vendor/applications/${id}`, {
        auth: true,
      }),
    /**
     * Apply. Answers may be incomplete — a draft is allowed to be unfinished,
     * and the form rules are enforced on submit instead.
     */
    create: (payload: {
      event_id: number;
      vendor_profile_id: number;
      requested_stall_type_id?: number | null;
      answers?: FormAnswerPayload;
    }) =>
      api<{ data: VendorApplication }>("/vendor/applications", {
        method: "POST",
        body: payload,
        auth: true,
      }),
    update: (
      id: number,
      payload: {
        requested_stall_type_id?: number | null;
        answers?: FormAnswerPayload;
      }
    ) =>
      api<{ data: VendorApplication }>(`/vendor/applications/${id}`, {
        method: "PUT",
        body: payload,
        auth: true,
      }),
    submit: (id: number) =>
      api<{ data: VendorApplication }>(`/vendor/applications/${id}/submit`, {
        method: "POST",
        auth: true,
      }),
    withdraw: (id: number, note: string) =>
      api<{ data: VendorApplication }>(`/vendor/applications/${id}/withdraw`, {
        method: "POST",
        body: { note },
        auth: true,
      }),
  },

  payments: {
    /** Returns where to send the payer. The browser never decides the outcome. */
    start: (applicationId: number) =>
      api<{
        data: {
          payment_id: number;
          reference: string;
          authorization_url: string;
        };
      }>(`/vendor/applications/${applicationId}/pay`, {
        method: "POST",
        auth: true,
      }),
    /**
     * Asks the server to check with the provider. Takes only a reference —
     * amount and status come from the provider, never from here.
     */
    verify: (reference: string) =>
      api<{
        data: {
          status: string;
          confirmed: boolean;
          amount: string;
          currency: string;
        };
      }>("/vendor/payments/verify", {
        method: "POST",
        body: { reference },
        auth: true,
      }),
    show: (id: number) =>
      api<{
        data: {
          status: string;
          confirmed: boolean;
          amount: string;
          currency: string;
          paid_at: string | null;
          reference: string;
        };
      }>(`/vendor/payments/${id}`, { auth: true }),
  },
};

/** Builds a query string, dropping empty values. */
const vendorQuery = (params: Record<string, unknown>) => {
  const q = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") q.set(k, String(v));
  });
  return q.toString();
};

/**
 * Admin vendor endpoints.
 *
 * Its own export rather than nested inside `admin`, which is already long.
 */
export const adminVendors = {
  stallTypes: {
    list: (eventSlug: string) =>
      api<{ data: VendorStallType[] }>(
        `/admin/events/${eventSlug}/stall-types`,
        { auth: true }
      ),
    create: (eventSlug: string, payload: Partial<VendorStallType>) =>
      api<{ data: VendorStallType }>(`/admin/events/${eventSlug}/stall-types`, {
        method: "POST",
        body: payload,
        auth: true,
      }),
    update: (id: number, payload: Partial<VendorStallType>) =>
      api<{ data: VendorStallType }>(`/admin/stall-types/${id}`, {
        method: "PUT",
        body: payload,
        auth: true,
      }),
    remove: (id: number) =>
      api(`/admin/stall-types/${id}`, { method: "DELETE", auth: true }),
  },

  applications: {
    list: (
      params: {
        page?: number;
        event_id?: number;
        status?: string;
        category?: string;
        stall_type_id?: number;
        is_returning?: boolean;
        search?: string;
      } = {}
    ) =>
      api<Paginated<VendorApplication>>(
        `/admin/vendor-applications?${vendorQuery(params)}`,
        { auth: true }
      ),
    show: (id: number) =>
      api<{ data: VendorApplication }>(`/admin/vendor-applications/${id}`, {
        auth: true,
      }),
    /**
     * One endpoint taking a target state — the transition rules live in the
     * backend state machine, not in a set of verb-shaped URLs.
     */
    transition: (
      id: number,
      payload: {
        to: VendorApplicationStatus;
        note?: string;
        stall_type_id?: number;
        fee_override_amount?: number;
        fee_note?: string;
        stall_number?: string;
      }
    ) =>
      api<{ data: VendorApplication }>(
        `/admin/vendor-applications/${id}/transition`,
        { method: "POST", body: payload, auth: true }
      ),
    bulkTransition: (payload: {
      ids: number[];
      to: VendorApplicationStatus;
      note?: string;
      stall_type_id?: number;
    }) =>
      api<{
        succeeded: number[];
        failed: { id: number; message: string }[];
      }>("/admin/vendor-applications/bulk-transition", {
        method: "POST",
        body: payload,
        auth: true,
      }),
    update: (
      id: number,
      payload: { stall_number?: string; admin_notes?: string }
    ) =>
      api<{ data: VendorApplication }>(`/admin/vendor-applications/${id}`, {
        method: "PATCH",
        body: payload,
        auth: true,
      }),
    markPaid: (
      id: number,
      payload: {
        amount?: number;
        currency?: string;
        reference?: string;
        channel?: string;
        paid_at?: string;
      }
    ) =>
      api(`/admin/vendor-applications/${id}/mark-paid`, {
        method: "POST",
        body: payload,
        auth: true,
      }),
  },

  profiles: {
    list: (
      params: {
        page?: number;
        search?: string;
        category?: string;
        returning?: boolean;
      } = {}
    ) =>
      api<Paginated<VendorProfile>>(
        `/admin/vendor-profiles?${vendorQuery(params)}`,
        { auth: true }
      ),
    show: (slug: string) =>
      api<{ data: VendorProfile }>(`/admin/vendor-profiles/${slug}`, {
        auth: true,
      }),
    history: (slug: string) =>
      api<{
        data: {
          total_applications: number;
          total_confirmed: number;
          acceptance_rate: number | null;
          paid_by_currency: Record<string, number>;
          last_participation: string | null;
          editions: { event: string; starts_at: string | null }[];
        };
      }>(`/admin/vendor-profiles/${slug}/history`, { auth: true }),
    update: (
      slug: string,
      payload: {
        internal_notes?: string;
        is_preferred?: boolean;
        is_public?: boolean;
      }
    ) =>
      api<{ data: VendorProfile }>(`/admin/vendor-profiles/${slug}`, {
        method: "PATCH",
        body: payload,
        auth: true,
      }),
  },

  payments: {
    list: (params: { page?: number; status?: string; search?: string } = {}) =>
      api<Paginated<Record<string, unknown>>>(
        `/admin/payments?${vendorQuery(params)}`,
        { auth: true }
      ),
    /** Grouped by currency — never one combined total. */
    summary: () =>
      api<{
        data: Record<
          string,
          {
            by_status: Record<string, { count: number; total: number }>;
            confirmed_total: number;
          }
        >;
      }>("/admin/payments/summary", { auth: true }),
  },
};

/* ------------------------------------------- vendor resources & command centre */

/** One item on the derived vendor checklist. Never stored — see the backend. */
export type VendorChecklistItem = {
  key: string;
  label: string;
  complete: boolean;
  /** Whether the vendor can do something about it themselves. */
  actionable: boolean;
  /** Who is holding it, when the vendor cannot act. */
  waiting: string | null;
  href: string | null;
};

export type VendorResourceKind =
  | "flyer"
  | "story_template"
  | "whatsapp"
  | "video"
  | "logo"
  | "caption_pack"
  | "guide"
  | "other";

export type VendorResource = {
  id: number;
  kind: VendorResourceKind;
  title: string;
  description: string | null;
  mime: string | null;
  size: number | null;
  /** False until the participation fee clears. The URL is withheld, not the row. */
  unlocked: boolean;
  url: string | null;
};

export type VendorGuide = {
  unlocked: boolean;
  has_guide: boolean;
  guide: string | null;
  marketing_copy: string | null;
  agreement_version: string | null;
  agreement_body: string | null;
  venue: string | null;
  address: string | null;
  starts_at: string | null;
};

/** Everything the dashboard needs, in one response. */
export type VendorDashboard = {
  profiles: VendorProfile[];
  applications: VendorApplication[];
  current: VendorApplication | null;
  checklist: VendorChecklistItem[];
  resources: VendorResource[];
  guide: VendorGuide | null;
};

export const vendorExtras = {
  /** One request rather than five — this is the most-loaded vendor page. */
  dashboard: () =>
    api<{ data: VendorDashboard }>("/vendor/dashboard", { auth: true }),

  checklist: (applicationId: number) =>
    api<{ data: VendorChecklistItem[] }>(
      `/vendor/applications/${applicationId}/checklist`,
      { auth: true }
    ),

  /** 403 until the fee is paid — the gate is on the backend. */
  resources: (applicationId: number) =>
    api<{ data: VendorResource[] }>(
      `/vendor/applications/${applicationId}/resources`,
      { auth: true }
    ),

  guide: (applicationId: number) =>
    api<{ data: VendorGuide }>(`/vendor/applications/${applicationId}/guide`, {
      auth: true,
    }),

  /** Records the download and returns where the file lives. */
  download: (applicationId: number, resourceId: number) =>
    api<{ data: { url: string | null; title: string } }>(
      `/vendor/applications/${applicationId}/resources/${resourceId}/download`,
      { method: "POST", auth: true }
    ),

  acceptAgreement: (applicationId: number) =>
    api<{ data: VendorApplication }>(
      `/vendor/applications/${applicationId}/accept-agreement`,
      { method: "POST", body: { accepted: true }, auth: true }
    ),
};

/* ------------------------------------------------------------ command centre */

export type EventOverview = {
  event: {
    id: number;
    slug: string;
    title: string;
    starts_at: string | null;
    is_published: boolean;
    vendor_applications_enabled: boolean;
    accepts_vendor_applications: boolean;
    vendor_capacity: number | null;
  };
  vendors: {
    total: number;
    submitted: number;
    accepted: number;
    awaiting_payment: number;
    paid: number;
    confirmed: number;
    waitlisted: number;
    rejected: number;
    expired: number;
    withdrawn: number;
    returning: number;
  };
  stalls: {
    id: number;
    name: string;
    amount: string;
    currency: string;
    capacity: number | null;
    taken: number;
    remaining: number | null;
    is_active: boolean;
  }[];
  guests: { registered: number; capacity: number };
  volunteers: { total: number; pending: number; accepted: number };
  /**
   * Payments and pledges are separate on purpose: a pledge is what someone said
   * they would send, a payment is what a gateway confirmed arrived. Both are
   * grouped by currency and never summed across.
   */
  money: {
    payments: Record<
      string,
      { received: number; pending: number; count: number }
    >;
    pledges: Record<string, { total: number; count: number }>;
  };
  check_ins: {
    vendors: number;
    guests: number;
    volunteers: number;
    total: number;
  };
};

export type CheckInParty = "vendor" | "guest" | "volunteer";

export type RosterRow = {
  type: CheckInParty;
  id: number;
  name: string | null;
  detail: string | null;
  email: string | null;
  checked_in: boolean;
  checked_in_at: string | null;
};

export type CheckInResult = {
  type: CheckInParty;
  id: number;
  status: "checked_in" | "already" | "not_found";
};

export type VendorStats = {
  total_businesses: number;
  businesses_traded: number;
  returning_businesses: number;
  returning_rate: number | null;
  total_applications: number;
  by_category: Record<string, number>;
  editions_per_vendor: Record<string, number>;
};

export const adminCommandCentre = {
  overview: (eventSlug: string) =>
    api<{ data: EventOverview }>(`/admin/events/${eventSlug}/overview`, {
      auth: true,
    }),

  vendorStats: () =>
    api<{ data: VendorStats }>("/admin/vendor-stats", { auth: true }),

  /** Everyone expected, so the scanner can search offline against a local copy. */
  roster: (eventSlug: string, type?: CheckInParty) =>
    api<{ data: RosterRow[] }>(
      `/admin/events/${eventSlug}/check-in/roster${type ? `?type=${type}` : ""}`,
      { auth: true }
    ),

  /**
   * Check people in. Always a BATCH — even one scan is a batch of one — because
   * that is what lets the page queue scans while the venue wifi is down and sync
   * them when it returns. Each row reports its own outcome.
   */
  checkIn: (
    eventSlug: string,
    entries: {
      type: CheckInParty;
      id: number;
      method?: "qr" | "manual" | "search";
      checked_in_at?: string;
    }[]
  ) =>
    api<{ data: CheckInResult[] }>(`/admin/events/${eventSlug}/check-in`, {
      method: "POST",
      body: { entries },
      auth: true,
    }),

  checkInSummary: (eventSlug: string) =>
    api<{
      data: {
        vendors: number;
        guests: number;
        volunteers: number;
        total: number;
      };
    }>(`/admin/events/${eventSlug}/check-in/summary`, { auth: true }),
};

/* ------------------------------------------------- admin vendor resource kit */

export type AdminVendorResource = {
  id: number;
  kind: VendorResourceKind;
  title: string;
  description: string | null;
  position: number;
  media_asset_id: number;
  url: string | null;
  mime: string | null;
  /** Which assets vendors actually use, and which nobody opens. */
  downloads_count: number;
};

export const adminVendorKit = {
  list: (eventSlug: string) =>
    api<{ data: AdminVendorResource[] }>(
      `/admin/events/${eventSlug}/vendor-resources`,
      { auth: true }
    ),

  add: (
    eventSlug: string,
    payload: {
      media_asset_id: number;
      kind: VendorResourceKind;
      title: string;
      description?: string;
    }
  ) =>
    api<{ data: AdminVendorResource }>(
      `/admin/events/${eventSlug}/vendor-resources`,
      { method: "POST", body: payload, auth: true }
    ),

  update: (
    id: number,
    payload: Partial<{
      kind: VendorResourceKind;
      title: string;
      description: string;
      position: number;
    }>
  ) =>
    api<{ data: AdminVendorResource }>(`/admin/vendor-resources/${id}`, {
      method: "PUT",
      body: payload,
      auth: true,
    }),

  remove: (id: number) =>
    api(`/admin/vendor-resources/${id}`, { method: "DELETE", auth: true }),

  /** The prose a confirmed vendor reads: guide, captions, agreement. */
  guide: (
    eventSlug: string,
    payload: {
      vendor_guide?: string | null;
      vendor_marketing_copy?: string | null;
      agreement_body?: string | null;
      agreement_version?: string | null;
    }
  ) =>
    api<{ data: Record<string, string | null> }>(
      `/admin/events/${eventSlug}/vendor-guide`,
      { method: "PUT", body: payload, auth: true }
    ),
};

// ---------------------------------------------------------------------------
// Koje Originals — bespoke clothing shop. Mirrors the /originals routes in
// backend/routes/api.php.
// ---------------------------------------------------------------------------

export type OriginalsGender = "men" | "women" | "unisex";

export type OriginalsFabric = {
  id: number;
  name: string;
  note: string | null;
  /** Price of the finished outfit in this fabric. */
  price: number;
  currency: string;
  /** Admin only. Retired fabrics stay on old orders but cannot be chosen. */
  is_active?: boolean;
};

export type OriginalsCollection = {
  id: number;
  slug: string;
  name: string;
  tagline: string | null;
  cover: string | null;
  position: number;
  is_active?: boolean;
  outfits_count?: number;
};

export type OriginalsOutfit = {
  id: number;
  slug: string;
  name: string;
  /** Collection slug. */
  collection: string | null;
  collection_name: string | null;
  gender: OriginalsGender;
  summary: string | null;
  description: string | null;
  lead_time: string | null;
  details: string[];
  /** "/storage/..." uploads or "/images/..." bundled photos; pass through imageUrl(). */
  images: string[];
  fabrics: OriginalsFabric[];
  is_featured: boolean;
  /** Admin only. */
  is_published?: boolean;
  position?: number;
  orders_count?: number;
};

export type OriginalsMeasurementField = {
  id: number;
  key: string;
  label: string;
  group: "Upper body" | "Lower body" | "Lengths";
  how_to: string | null;
  applies_to: OriginalsGender[];
  position: number;
  is_active?: boolean;
};

export type OriginalsVideo =
  | { kind: "youtube"; id: string; title: string }
  | { kind: "file"; src: string; title: string };

export type OriginalsOrderMethod = "enter" | "upload" | "fitting";

export type OriginalsOrderStatus =
  | "received"
  | "reviewing"
  | "awaiting_payment"
  | "in_production"
  | "ready"
  | "completed"
  | "cancelled";

/** What the order form sends. Files go as multipart, so this is not JSON. */
export type OriginalsOrderPayload = {
  fabric_id: number;
  needed_by?: string;
  notes?: string;
  measurement_method: OriginalsOrderMethod;
  unit?: "cm" | "in";
  measurements?: Record<string, number>;
  custom_measurements?: { name: string; value: number }[];
  pasted_measurements?: string;
  files?: File[];
  fitting_type?: "in-person" | "video";
  fitting_date?: string;
  name: string;
  email: string;
  phone: string;
  city?: string;
  contact_by?: "whatsapp" | "call" | "email";
};

export type OriginalsOrder = {
  id: number;
  reference: string;
  status: OriginalsOrderStatus;
  status_label: string;
  created_at: string;
  updated_at: string;
  outfit: { slug: string | null; name: string; image: string | null };
  fabric: { name: string; price: number; currency: string };
  customer: {
    name: string;
    email: string;
    phone: string;
    city: string | null;
    contact_by: "whatsapp" | "call" | "email";
    has_account: boolean;
  };
  needed_by: string | null;
  notes: string | null;
  measurement_method: OriginalsOrderMethod;
  unit: "cm" | "in" | null;
  measurements: { key: string; label: string; value: number }[];
  custom_measurements: { name: string; value: number }[];
  pasted_measurements: string | null;
  fitting_type: "in-person" | "video" | null;
  fitting_date: string | null;
  /** Only on the single-order endpoint. URLs are signed and expire in an hour. */
  files?: { id: number; name: string; mime: string | null; size: number; url: string }[];
  admin_notes: string | null;
};

/** The admin outfit editor payload: details, photo paths and fabrics in one save. */
export type OriginalsOutfitInput = {
  collection_id: number;
  name: string;
  gender: OriginalsGender;
  summary?: string | null;
  description?: string | null;
  lead_time?: string | null;
  details?: string[];
  is_featured?: boolean;
  is_published?: boolean;
  images?: string[];
  fabrics: { id?: number; name: string; note?: string | null; price: number; is_active?: boolean }[];
};

export type OriginalsFieldInput = Pick<OriginalsMeasurementField, "label" | "group" | "how_to" | "applies_to"> & {
  is_active?: boolean;
};

/**
 * POST multipart (for file uploads), with the stored token when there is one.
 * The api() helper sends JSON only, so the Originals uploads go through here.
 */
async function postMultipart<T>(path: string, fd: FormData, auth: boolean): Promise<T> {
  const token = getToken();
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        ...(auth && token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: fd,
      signal: AbortSignal.timeout(300_000),
    });
  } catch (err) {
    throw new ApiError(
      err instanceof DOMException && err.name === "TimeoutError"
        ? "The upload took too long. Check your connection or try smaller files."
        : "Could not reach the server. Check your connection and try again.",
      0
    );
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(
      res.status === 429
        ? "Too many attempts. Please wait a moment and try again."
        : (data as { message?: string }).message ?? "Request failed",
      res.status,
      (data as { errors?: Record<string, string[]> }).errors
    );
  }
  return data as T;
}

/** Flatten the order payload into Laravel-style multipart keys: a[b], a[0][c]. */
function orderFormData(p: OriginalsOrderPayload): FormData {
  const fd = new FormData();
  const put = (k: string, v: string | number | undefined | null) => {
    if (v !== undefined && v !== null && v !== "") fd.append(k, String(v));
  };
  put("fabric_id", p.fabric_id);
  put("needed_by", p.needed_by);
  put("notes", p.notes);
  put("measurement_method", p.measurement_method);
  put("unit", p.unit);
  Object.entries(p.measurements ?? {}).forEach(([k, v]) => put(`measurements[${k}]`, v));
  (p.custom_measurements ?? []).forEach((c, i) => {
    put(`custom_measurements[${i}][name]`, c.name);
    put(`custom_measurements[${i}][value]`, c.value);
  });
  put("pasted_measurements", p.pasted_measurements);
  (p.files ?? []).forEach((f) => fd.append("files[]", f));
  put("fitting_type", p.fitting_type);
  put("fitting_date", p.fitting_date);
  put("name", p.name);
  put("email", p.email);
  put("phone", p.phone);
  put("city", p.city);
  put("contact_by", p.contact_by);
  return fd;
}

export const originals = {
  /** Every active collection and visible outfit, in one request. */
  catalogue: () =>
    api<{ collections: OriginalsCollection[]; outfits: OriginalsOutfit[] }>("/originals/catalogue"),
  outfit: (slug: string) => api<{ data: OriginalsOutfit }>(`/originals/outfits/${slug}`),
  /** The measurements the order form asks for, and the guide video. */
  guide: () =>
    api<{ measurement_fields: OriginalsMeasurementField[]; video: OriginalsVideo | null }>("/originals/guide"),
  /** Place an order. Signed-in customers are linked automatically. */
  placeOrder: (outfitSlug: string, payload: OriginalsOrderPayload) =>
    postMultipart<{ data: { reference: string; outfit: string; lead_time: string | null }; message: string }>(
      `/originals/outfits/${outfitSlug}/orders`,
      orderFormData(payload),
      true
    ),
};

// --- Uniform & bulk production requests -----------------------------------

export type OriginalsBulkStatus =
  | "new"
  | "contacted"
  | "quoted"
  | "sampling"
  | "in_production"
  | "delivered"
  | "cancelled";

export type OriginalsBulkSizing = "breakdown" | "sheet" | "visit";

/** Which page a request comes from: Uniforms, or Bulk Production (brands, retailers, groups). */
export type OriginalsBulkKind = "uniforms" | "production";

export type OriginalsBulkOptions = {
  kind: OriginalsBulkKind;
  org_types: Record<string, string>;
  items: string[];
  min_quantity: number;
};

/** What the request form sends. Files go as multipart. */
export type OriginalsBulkPayload = {
  kind: OriginalsBulkKind;
  organisation: string;
  org_type: string;
  contact_name: string;
  email: string;
  phone: string;
  city?: string;
  contact_by?: "whatsapp" | "call" | "email";
  items: string[];
  quantity: number;
  sizing_method: OriginalsBulkSizing;
  size_breakdown?: { size: string; quantity: number }[];
  deadline?: string;
  budget?: string;
  fabric_preference?: string;
  colours?: string;
  needs_branding?: boolean;
  notes?: string;
  logo?: File[];
  references?: File[];
  sheet?: File[];
};

export type OriginalsBulkRequest = {
  id: number;
  reference: string;
  kind: OriginalsBulkKind;
  kind_label: string;
  status: OriginalsBulkStatus;
  status_label: string;
  created_at: string;
  updated_at: string;
  organisation: string;
  org_type: string;
  org_type_label: string;
  contact: {
    name: string;
    email: string;
    phone: string;
    city: string | null;
    contact_by: "whatsapp" | "call" | "email";
    has_account: boolean;
  };
  items: string[];
  quantity: number;
  sizing_method: OriginalsBulkSizing;
  size_breakdown: { size: string; quantity: number }[];
  deadline: string | null;
  budget: string | null;
  fabric_preference: string | null;
  colours: string | null;
  needs_branding: boolean;
  notes: string | null;
  quoted_amount: number | null;
  currency: string;
  admin_notes: string | null;
  /** Only on the single-request endpoint. URLs are signed and expire in an hour. */
  files?: { id: number; kind: "logo" | "reference" | "sheet"; name: string; mime: string | null; size: number; url: string }[];
};

function bulkFormData(p: OriginalsBulkPayload): FormData {
  const fd = new FormData();
  const put = (k: string, v: string | number | undefined | null) => {
    if (v !== undefined && v !== null && v !== "") fd.append(k, String(v));
  };
  put("kind", p.kind);
  put("organisation", p.organisation);
  put("org_type", p.org_type);
  put("contact_name", p.contact_name);
  put("email", p.email);
  put("phone", p.phone);
  put("city", p.city);
  put("contact_by", p.contact_by);
  p.items.forEach((item) => fd.append("items[]", item));
  put("quantity", p.quantity);
  put("sizing_method", p.sizing_method);
  (p.size_breakdown ?? []).forEach((row, i) => {
    put(`size_breakdown[${i}][size]`, row.size);
    put(`size_breakdown[${i}][quantity]`, row.quantity);
  });
  put("deadline", p.deadline);
  put("budget", p.budget);
  put("fabric_preference", p.fabric_preference);
  put("colours", p.colours);
  fd.append("needs_branding", p.needs_branding ? "1" : "0");
  put("notes", p.notes);
  (p.logo ?? []).forEach((f) => fd.append("logo[]", f));
  (p.references ?? []).forEach((f) => fd.append("references[]", f));
  (p.sheet ?? []).forEach((f) => fd.append("sheet[]", f));
  return fd;
}

export const originalsBulk = {
  options: (kind: OriginalsBulkKind) => api<OriginalsBulkOptions>(`/originals/bulk-options?kind=${kind}`),
  submit: (payload: OriginalsBulkPayload) =>
    postMultipart<{ data: { reference: string }; message: string }>(
      "/originals/bulk-requests",
      bulkFormData(payload),
      true
    ),
};

export const adminOriginals = {
  bulkRequests: {
    list: (params: { page?: number; status?: string; search?: string; kind?: string } = {}) => {
      const q = new URLSearchParams();
      if (params.kind) q.set("kind", params.kind);
      if (params.page) q.set("page", String(params.page));
      if (params.status) q.set("status", params.status);
      if (params.search) q.set("search", params.search);
      return api<
        Paginated<OriginalsBulkRequest> & {
          statuses: Record<OriginalsBulkStatus, string>;
          kinds: Record<OriginalsBulkKind, string>;
          counts: Partial<Record<OriginalsBulkStatus, number>>;
        }
      >(`/admin/originals/bulk-requests?${q}`, { auth: true });
    },
    show: (reference: string) =>
      api<{ data: OriginalsBulkRequest }>(`/admin/originals/bulk-requests/${reference}`, { auth: true }),
    update: (
      reference: string,
      payload: { status?: OriginalsBulkStatus; quoted_amount?: number | null; admin_notes?: string | null }
    ) =>
      api<{ data: OriginalsBulkRequest }>(`/admin/originals/bulk-requests/${reference}`, {
        method: "PATCH",
        body: payload,
        auth: true,
      }),
    remove: (reference: string) =>
      api(`/admin/originals/bulk-requests/${reference}`, { method: "DELETE", auth: true }),
  },

  orders: {
    list: (params: { page?: number; status?: string; search?: string } = {}) => {
      const q = new URLSearchParams();
      if (params.page) q.set("page", String(params.page));
      if (params.status) q.set("status", params.status);
      if (params.search) q.set("search", params.search);
      return api<
        Paginated<OriginalsOrder> & {
          statuses: Record<OriginalsOrderStatus, string>;
          counts: Partial<Record<OriginalsOrderStatus, number>>;
        }
      >(`/admin/originals/orders?${q}`, { auth: true });
    },
    show: (reference: string) =>
      api<{ data: OriginalsOrder }>(`/admin/originals/orders/${reference}`, { auth: true }),
    update: (reference: string, payload: { status?: OriginalsOrderStatus; admin_notes?: string | null }) =>
      api<{ data: OriginalsOrder }>(`/admin/originals/orders/${reference}`, {
        method: "PATCH",
        body: payload,
        auth: true,
      }),
    remove: (reference: string) => api(`/admin/originals/orders/${reference}`, { method: "DELETE", auth: true }),
  },

  collections: {
    list: () => api<{ data: OriginalsCollection[] }>("/admin/originals/collections", { auth: true }),
    create: (payload: { name: string; tagline?: string | null; cover?: string | null; is_active?: boolean }) =>
      api<{ data: OriginalsCollection }>("/admin/originals/collections", { method: "POST", body: payload, auth: true }),
    update: (
      slug: string,
      payload: { name: string; tagline?: string | null; cover?: string | null; is_active?: boolean; position?: number }
    ) =>
      api<{ data: OriginalsCollection }>(`/admin/originals/collections/${slug}`, {
        method: "PUT",
        body: payload,
        auth: true,
      }),
    remove: (slug: string) => api(`/admin/originals/collections/${slug}`, { method: "DELETE", auth: true }),
    reorder: (ids: number[]) =>
      api("/admin/originals/collections/reorder", { method: "PUT", body: { ids }, auth: true }),
  },

  outfits: {
    list: () => api<{ data: OriginalsOutfit[] }>("/admin/originals/outfits", { auth: true }),
    show: (slug: string) => api<{ data: OriginalsOutfit }>(`/admin/originals/outfits/${slug}`, { auth: true }),
    create: (payload: OriginalsOutfitInput) =>
      api<{ data: OriginalsOutfit }>("/admin/originals/outfits", { method: "POST", body: payload, auth: true }),
    update: (slug: string, payload: OriginalsOutfitInput) =>
      api<{ data: OriginalsOutfit }>(`/admin/originals/outfits/${slug}`, { method: "PUT", body: payload, auth: true }),
    remove: (slug: string) => api(`/admin/originals/outfits/${slug}`, { method: "DELETE", auth: true }),
    reorder: (ids: number[]) =>
      api("/admin/originals/outfits/reorder", { method: "PUT", body: { ids }, auth: true }),
  },

  measurementFields: {
    list: () => api<{ data: OriginalsMeasurementField[] }>("/admin/originals/measurement-fields", { auth: true }),
    create: (payload: OriginalsFieldInput) =>
      api<{ data: OriginalsMeasurementField }>("/admin/originals/measurement-fields", {
        method: "POST",
        body: payload,
        auth: true,
      }),
    update: (id: number, payload: OriginalsFieldInput) =>
      api<{ data: OriginalsMeasurementField }>(`/admin/originals/measurement-fields/${id}`, {
        method: "PUT",
        body: payload,
        auth: true,
      }),
    reorder: (ids: number[]) =>
      api("/admin/originals/measurement-fields/reorder", { method: "PUT", body: { ids }, auth: true }),
    remove: (id: number) => api(`/admin/originals/measurement-fields/${id}`, { method: "DELETE", auth: true }),
  },

  video: {
    show: () => api<{ video: OriginalsVideo | null }>("/admin/originals/guide-video", { auth: true }),
    setYoutube: (link: string) => {
      const fd = new FormData();
      fd.append("type", "youtube");
      fd.append("youtube", link);
      return postMultipart<{ video: OriginalsVideo | null }>("/admin/originals/guide-video", fd, true);
    },
    upload: (file: File) => {
      const fd = new FormData();
      fd.append("type", "file");
      fd.append("file", file);
      return postMultipart<{ video: OriginalsVideo | null }>("/admin/originals/guide-video", fd, true);
    },
    remove: () => {
      const fd = new FormData();
      fd.append("type", "none");
      return postMultipart<{ video: OriginalsVideo | null }>("/admin/originals/guide-video", fd, true);
    },
  },
};

// ---------------------------------------------------------------------------
// Koje Essentials — ready-to-wear shop. Mirrors the /essentials routes in
// backend/routes/api.php. Phase 1: catalogue + admin catalogue screens.
// ---------------------------------------------------------------------------

export type EssentialsGender = "men" | "women";

export type EssentialsCategory = {
  id: number;
  gender: EssentialsGender;
  name: string;
  slug: string;
  /** Admin only. */
  position?: number;
  is_active?: boolean;
  products_count?: number;
};

export type EssentialsColor = { id: number; name: string; hex: string };

export type EssentialsVariant = {
  id: number;
  color_id: number | null;
  color: string | null;
  size: string;
  /** Public: capped at 10. Admin: the real count. */
  stock: number;
  /** Admin only. */
  sku?: string | null;
};

export type EssentialsProduct = {
  id: number;
  slug: string;
  name: string;
  gender: EssentialsGender;
  category_id: number;
  category: string | null;
  summary: string | null;
  details: string[];
  price: number;
  compare_at_price: number | null;
  is_new: boolean;
  is_best_seller: boolean;
  images: string[];
  colors: EssentialsColor[];
  variants: EssentialsVariant[];
  /** Every size, summed across colours. */
  sizes: { label: string; stock: number }[];
  /** Admin only. */
  is_published?: boolean;
  position?: number;
};

export type EssentialsDeliveryZone = {
  id: number;
  name: string;
  areas: string | null;
  fee: number;
  eta: string | null;
  /** Admin only. */
  position?: number;
  is_active?: boolean;
};

export type EssentialsPickupPoint = {
  id: number;
  name: string;
  address: string;
  hours: string | null;
  fee: number;
  /** Admin only. */
  position?: number;
  is_active?: boolean;
};

export type EssentialsCatalogue = {
  categories: EssentialsCategory[];
  products: EssentialsProduct[];
  delivery_zones: EssentialsDeliveryZone[];
  pickup_points: EssentialsPickupPoint[];
};

export type EssentialsProductInput = {
  category_id: number;
  name: string;
  summary?: string | null;
  details?: string[];
  price: number;
  compare_at_price?: number | null;
  is_new?: boolean;
  is_best_seller?: boolean;
  is_published?: boolean;
  images?: string[];
  colors?: { id?: number; name: string; hex: string }[];
  variants: { color?: string | null; size: string; stock: number; sku?: string | null }[];
};

export type EssentialsZoneInput = { name: string; areas?: string | null; fee: number; eta?: string | null; is_active?: boolean };
export type EssentialsPickupInput = { name: string; address: string; hours?: string | null; fee: number; is_active?: boolean };

export type EssentialsCartItem = { slug: string; size: string; color?: string | null; qty: number };

export type EssentialsCartRequest = {
  items: EssentialsCartItem[];
  method: "delivery" | "pickup";
  zone_id?: number | null;
  pickup_id?: number | null;
  /** Discount code, if any. */
  code?: string | null;
  /** Lets the quote check "once per customer" / "first order" codes early. */
  email?: string | null;
};

export type EssentialsLineProblem = "removed" | "sold_out" | "only_n_left";

export type EssentialsQuoteLine = {
  key: string;
  slug: string;
  size: string;
  color: string | null;
  qty: number;
  name: string | null;
  image: string | null;
  unit_price: number;
  compare_at_price: number | null;
  line_total: number;
  /** How many can be bought (capped at 10). */
  available: number;
  problem: EssentialsLineProblem | null;
};

export type EssentialsQuote = {
  lines: EssentialsQuoteLine[];
  problems: number;
  subtotal: number;
  delivery_fee: number;
  discount: number;
  /** The code that was applied, or null. */
  discount_code: { id: number; code: string; type: "percent" | "fixed" | "free_delivery"; label: string } | null;
  /** Why the code given can't be used ("That code has expired."), or null. */
  code_error: string | null;
  total: number;
  currency: string;
  method: "delivery" | "pickup";
  place: { id: number; name: string; detail: string | null } | null;
};

export type EssentialsCheckoutPayload = EssentialsCartRequest & {
  name: string;
  email: string;
  phone: string;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  landmark?: string | null;
  notes?: string | null;
};

export type EssentialsPaidOrder = {
  reference: string;
  paid: boolean;
  /** The payment is still going through (e.g. a bank transfer): check again shortly. */
  pending: boolean;
  payment_status: string;
  status: string;
  method: "delivery" | "pickup";
  place_name: string;
  /** Delivery: the zone's ETA. Pickup: address · opening hours. */
  place_detail: string | null;
  name: string;
  email: string;
  phone: string;
  address: string | null;
  city: string | null;
  state: string | null;
  landmark: string | null;
  subtotal: number;
  delivery_fee: number;
  discount: number;
  discount_code: string | null;
  total: number;
  items: { name: string; slug: string; size: string; color: string | null; image: string | null; qty: number; line_total: number }[];
};

/** An order as its customer sees it. Address/phone only in My Orders (`full`). */
export type EssentialsCustomerOrder = {
  reference: string;
  status: EssentialsOrderStatus;
  status_label: string;
  method: "delivery" | "pickup";
  place_name: string | null;
  place_detail: string | null;
  city: string | null;
  state: string | null;
  subtotal: number;
  delivery_fee: number;
  discount: number;
  discount_code: string | null;
  total: number;
  created_at: string;
  paid_at: string | null;
  packed_at: string | null;
  dispatched_at: string | null;
  completed_at: string | null;
  cancelled_at: string | null;
  refunded_at: string | null;
  items: { name: string; slug: string; size: string; color: string | null; image: string | null; qty: number; line_total: number }[];
  name?: string;
  phone?: string;
  address?: string | null;
  landmark?: string | null;
};

export const essentials = {
  /** Categories, visible products, delivery zones and pickup points, in one request. */
  catalogue: () => api<EssentialsCatalogue>("/essentials/catalogue"),
  product: (slug: string) => api<{ data: EssentialsProduct }>(`/essentials/products/${slug}`),
  /** Re-price the cart on the server (prices, stock, delivery fee). */
  quote: (body: EssentialsCartRequest) =>
    api<{ data: EssentialsQuote }>("/essentials/cart/quote", { method: "POST", body }),
  /**
   * Place the order and get the payment page to send the customer to. A 422
   * whose body has `quote` means the cart changed (sold out, fewer left).
   * Signed-in customers are linked to the order, so the token is sent if present.
   */
  checkout: (body: EssentialsCheckoutPayload) =>
    api<{ data: { reference: string; authorization_url: string } }>("/essentials/checkout", {
      method: "POST",
      body,
      auth: true,
    }),
  /** Confirm the payment the customer came back with. */
  verify: (reference: string) =>
    api<{ data: EssentialsPaidOrder }>("/essentials/checkout/verify", { method: "POST", body: { reference } }),
  /** Guest tracking: order number and checkout email must both match. */
  track: (reference: string, email: string) =>
    api<{ data: EssentialsCustomerOrder }>("/essentials/orders/track", { method: "POST", body: { reference, email } }),
  /** Signed-in orders, plus how many guest orders under this email could be added by link. */
  myOrders: () => api<{ data: EssentialsCustomerOrder[]; unlinked: number }>("/essentials/my-orders", { auth: true }),
  /** Email a one-time link that adds this email's guest orders to the account. */
  requestLink: () => api<{ message: string }>("/essentials/my-orders/link-request", { method: "POST", auth: true }),
};

type DeliveryKind = "delivery-zones" | "pickup-points";

const deliveryList = <Row, Input>(kind: DeliveryKind) => ({
  list: () => api<{ data: Row[] }>(`/admin/essentials/${kind}`, { auth: true }),
  create: (payload: Input) => api<{ data: Row }>(`/admin/essentials/${kind}`, { method: "POST", body: payload, auth: true }),
  update: (id: number, payload: Input) =>
    api<{ data: Row }>(`/admin/essentials/${kind}/${id}`, { method: "PUT", body: payload, auth: true }),
  remove: (id: number) => api(`/admin/essentials/${kind}/${id}`, { method: "DELETE", auth: true }),
  reorder: (ids: number[]) => api(`/admin/essentials/${kind}/reorder`, { method: "PUT", body: { ids }, auth: true }),
});

export type EssentialsOrderStatus =
  | "pending_payment"
  | "paid"
  | "packed"
  | "shipped"
  | "ready"
  | "delivered"
  | "collected"
  | "cancelled"
  | "refunded";

/** An Essentials order on the admin desk. items/events/payments only on the detail call. */
export type EssentialsAdminOrder = {
  id: number;
  reference: string;
  status: EssentialsOrderStatus;
  status_label: string;
  /** Where staff may move it next. */
  next: { status: EssentialsOrderStatus; label: string }[];
  customer: { name: string; email: string; phone: string; has_account: boolean };
  method: "delivery" | "pickup";
  place_name: string | null;
  place_detail: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  landmark: string | null;
  notes: string | null;
  subtotal: number;
  delivery_fee: number;
  discount: number;
  discount_code: string | null;
  total: number;
  currency: string;
  needs_attention: boolean;
  attention_note: string | null;
  admin_notes: string | null;
  /** email type → when it was sent. */
  emails_sent: Partial<Record<"confirmed" | "new_order" | "shipped" | "ready" | "completed", string>>;
  items_count?: number;
  qty_count?: number;
  created_at: string;
  paid_at: string | null;
  packed_at: string | null;
  dispatched_at: string | null;
  completed_at: string | null;
  cancelled_at: string | null;
  refunded_at: string | null;
  items?: {
    id: number;
    name: string;
    slug: string;
    size: string;
    color: string | null;
    image: string | null;
    unit_price: number;
    qty: number;
    qty_taken: number;
    line_total: number;
  }[];
  events?: { id: number; from_status: string | null; to_status: string; label: string; note: string | null; by: string | null; at: string }[];
  payments?: {
    id: number;
    provider: string;
    reference: string;
    status: string;
    amount: number;
    channel: string | null;
    paid_at: string | null;
    created_at: string;
  }[];
};

export type EssentialsOrderFilters = {
  page?: number;
  status?: string;
  method?: string;
  from?: string;
  to?: string;
  attention?: boolean;
  search?: string;
};

export type EssentialsDiscountType = "percent" | "fixed" | "free_delivery";

export type EssentialsDiscount = {
  id: number;
  code: string;
  description: string | null;
  type: EssentialsDiscountType;
  value: number;
  min_subtotal: number | null;
  starts_at: string | null;
  ends_at: string | null;
  max_uses: number | null;
  max_uses_per_email: number | null;
  first_order_only: boolean;
  /** Paid orders that used it. */
  uses: number;
  /** Total naira taken off by it. */
  discounted: number;
  applies_to: "all" | "men" | "women" | "categories";
  category_ids: number[];
  is_active: boolean;
  state: "live" | "off" | "scheduled" | "expired" | "used_up";
};

export type EssentialsDiscountInput = Omit<EssentialsDiscount, "id" | "uses" | "discounted" | "state" | "value"> & {
  value: number | null;
};

export type EssentialsRedemption = {
  id: number;
  email: string;
  amount: number;
  at: string;
  order: { reference: string; name: string; total: number; status_label: string } | null;
};

export type EssentialsSettings = {
  orders_email: string | null;
  orders_email_fallback: string | null;
  low_stock_threshold: number;
  abandon_after_hours: number;
};

/** One size of one product at or below the low-stock alert. */
export type EssentialsLowStockItem = { product: string; slug: string; color: string | null; size: string; stock: number };

/** The shop numbers on the admin dashboard (confirmed money only, Lagos time). */
export type EssentialsDashboard = {
  today: { orders: number; total: number };
  month: { orders: number; total: number };
  to_pack: number;
  attention: number;
  low_stock_threshold: number;
  low_stock: { out: number; low: number; items: EssentialsLowStockItem[] };
};

/** Query string for the order list and its CSV export (same filters). */
export const essentialsOrderQuery = (f: EssentialsOrderFilters) => {
  const q = new URLSearchParams();
  if (f.page) q.set("page", String(f.page));
  if (f.status) q.set("status", f.status);
  if (f.method) q.set("method", f.method);
  if (f.from) q.set("from", f.from);
  if (f.to) q.set("to", f.to);
  if (f.attention) q.set("attention", "1");
  if (f.search) q.set("search", f.search);
  return q.toString();
};

export const adminEssentials = {
  orders: {
    list: (f: EssentialsOrderFilters) =>
      api<
        Paginated<EssentialsAdminOrder> & {
          statuses: Record<EssentialsOrderStatus, string>;
          counts: Partial<Record<EssentialsOrderStatus, number>>;
          attention: number;
        }
      >(`/admin/essentials/orders?${essentialsOrderQuery(f)}`, { auth: true }),
    show: (ref: string) => api<{ data: EssentialsAdminOrder }>(`/admin/essentials/orders/${ref}`, { auth: true }),
    move: (ref: string, body: { status: EssentialsOrderStatus; note?: string | null; restock?: boolean }) =>
      api<{ data: EssentialsAdminOrder }>(`/admin/essentials/orders/${ref}/status`, { method: "POST", body, auth: true }),
    saveNotes: (ref: string, admin_notes: string | null) =>
      api<{ data: EssentialsAdminOrder }>(`/admin/essentials/orders/${ref}`, { method: "PATCH", body: { admin_notes }, auth: true }),
    resolve: (ref: string, note?: string | null) =>
      api<{ data: EssentialsAdminOrder }>(`/admin/essentials/orders/${ref}/resolve`, { method: "POST", body: { note }, auth: true }),
  },

  discounts: {
    list: () => api<{ data: EssentialsDiscount[] }>("/admin/essentials/discounts", { auth: true }),
    create: (body: EssentialsDiscountInput) =>
      api<{ data: EssentialsDiscount }>("/admin/essentials/discounts", { method: "POST", body, auth: true }),
    update: (id: number, body: EssentialsDiscountInput) =>
      api<{ data: EssentialsDiscount }>(`/admin/essentials/discounts/${id}`, { method: "PUT", body, auth: true }),
    setActive: (id: number, is_active: boolean) =>
      api<{ data: EssentialsDiscount }>(`/admin/essentials/discounts/${id}/active`, { method: "PATCH", body: { is_active }, auth: true }),
    remove: (id: number) => api(`/admin/essentials/discounts/${id}`, { method: "DELETE", auth: true }),
    redemptions: (id: number) =>
      api<{ data: EssentialsRedemption[] }>(`/admin/essentials/discounts/${id}/redemptions`, { auth: true }),
  },

  settings: {
    show: () => api<{ data: EssentialsSettings }>("/admin/essentials/settings", { auth: true }),
    update: (body: Partial<Pick<EssentialsSettings, "orders_email" | "low_stock_threshold" | "abandon_after_hours">>) =>
      api<{ data: EssentialsSettings }>("/admin/essentials/settings", { method: "PUT", body, auth: true }),
  },

  dashboard: () => api<{ data: EssentialsDashboard }>("/admin/essentials/dashboard", { auth: true }),

  products: {
    list: (params: { search?: string; gender?: string; category?: number | string; stock?: "out" | "low" | "" } = {}) => {
      const q = new URLSearchParams();
      if (params.search) q.set("search", params.search);
      if (params.gender) q.set("gender", params.gender);
      if (params.category) q.set("category", String(params.category));
      if (params.stock) q.set("stock", params.stock);
      return api<{ data: EssentialsProduct[] }>(`/admin/essentials/products?${q}`, { auth: true });
    },
    show: (slug: string) => api<{ data: EssentialsProduct }>(`/admin/essentials/products/${slug}`, { auth: true }),
    create: (payload: EssentialsProductInput) =>
      api<{ data: EssentialsProduct }>("/admin/essentials/products", { method: "POST", body: payload, auth: true }),
    update: (slug: string, payload: EssentialsProductInput) =>
      api<{ data: EssentialsProduct }>(`/admin/essentials/products/${slug}`, { method: "PUT", body: payload, auth: true }),
    publish: (slug: string, is_published: boolean) =>
      api<{ data: EssentialsProduct }>(`/admin/essentials/products/${slug}/publish`, {
        method: "PATCH",
        body: { is_published },
        auth: true,
      }),
    remove: (slug: string) => api(`/admin/essentials/products/${slug}`, { method: "DELETE", auth: true }),
    reorder: (ids: number[]) => api("/admin/essentials/products/reorder", { method: "PUT", body: { ids }, auth: true }),
  },

  categories: {
    list: () => api<{ data: EssentialsCategory[] }>("/admin/essentials/categories", { auth: true }),
    create: (payload: { gender: EssentialsGender; name: string; is_active?: boolean }) =>
      api<{ data: EssentialsCategory }>("/admin/essentials/categories", { method: "POST", body: payload, auth: true }),
    update: (id: number, payload: { gender: EssentialsGender; name: string; is_active?: boolean }) =>
      api<{ data: EssentialsCategory }>(`/admin/essentials/categories/${id}`, { method: "PUT", body: payload, auth: true }),
    remove: (id: number) => api(`/admin/essentials/categories/${id}`, { method: "DELETE", auth: true }),
    reorder: (ids: number[]) => api("/admin/essentials/categories/reorder", { method: "PUT", body: { ids }, auth: true }),
  },

  deliveryZones: deliveryList<EssentialsDeliveryZone, EssentialsZoneInput>("delivery-zones"),
  pickupPoints: deliveryList<EssentialsPickupPoint, EssentialsPickupInput>("pickup-points"),
};
