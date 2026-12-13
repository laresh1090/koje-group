"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import AdminShell from "@/components/admin/adminShell";
import StatDetailModal, {
  type StatDetail,
} from "@/components/admin/statDetailModal";
import { useAuth } from "@/components/providers/authProvider";
import { admin, adminEssentials, adminVendors, type EssentialsDashboard, type EventItem } from "@/utils/api";

/** Low-stock sizes listed in the tile's pop-up; the rest are one link away. */
const LOW_STOCK_ROWS = 12;

/** One tile. `tone` is meaning, not decoration — see the groups below. */
type Stat = {
  label: string;
  value: string | number;
  href: string;
  icon: string;
  tone?: "is-brand" | "is-good" | "is-warn";
  /** Shown under the number when there is something worth adding. */
  note?: string;
  /** What the modal shows when this tile is clicked. */
  detail?: Omit<StatDetail, "title" | "value" | "icon" | "tone">;
};

function DashboardContent() {
  const { user } = useAuth();

  const [events, setEvents] = useState<EventItem[]>([]);
  const [eventTotal, setEventTotal] = useState<number | null>(null);
  const [regTotal, setRegTotal] = useState<number | null>(null);
  const [subTotal, setSubTotal] = useState<number | null>(null);
  const [msgTotal, setMsgTotal] = useState<number | null>(null);
  const [volTotal, setVolTotal] = useState<number | null>(null);

  const [pendingApps, setPendingApps] = useState<number | null>(null);
  const [awaitingPayment, setAwaitingPayment] = useState<number | null>(null);
  const [waitlisted, setWaitlisted] = useState<number | null>(null);
  const [confirmedVendors, setConfirmedVendors] = useState<number | null>(null);
  const [vendorCount, setVendorCount] = useState<number | null>(null);
  const [paymentsNgn, setPaymentsNgn] = useState<number | null>(null);
  const [donationsNgn, setDonationsNgn] = useState<number | null>(null);
  const [pledged, setPledged] = useState<number | null>(null);
  const [shop, setShop] = useState<EssentialsDashboard | null>(null);

  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState<StatDetail | null>(null);

  useEffect(() => {
    let active = true;

    /* Every panel of the dashboard in one pass. `allSettled`, not `all`: a
       dashboard that shows nothing because one endpoint is down is worse than
       one that shows nine tiles and a dash in the tenth. */
    Promise.allSettled([
      admin.events.list(),
      admin.registrations.all(),
      admin.newsletterSubscribers(),
      admin.contactMessages(),
      admin.submissions.list("volunteer"),
      adminVendors.applications.list({ status: "submitted" }),
      adminVendors.applications.list({ status: "awaiting_payment" }),
      adminVendors.applications.list({ status: "waitlisted" }),
      adminVendors.applications.list({ status: "confirmed" }),
      adminVendors.profiles.list({}),
      adminVendors.payments.summary(),
      admin.donations.summary(),
      adminEssentials.dashboard(),
    ]).then((results) => {
      if (!active) return;

      const value = <T,>(i: number): T | null =>
        results[i].status === "fulfilled"
          ? ((results[i] as PromiseFulfilledResult<T>).value as T)
          : null;

      const ev = value<Awaited<ReturnType<typeof admin.events.list>>>(0);
      if (ev) {
        setEvents(ev.data);
        setEventTotal(ev.meta?.total ?? ev.data.length);
      }

      const regs = value<{ meta?: { total?: number }; data: unknown[] }>(1);
      if (regs) setRegTotal(regs.meta?.total ?? regs.data.length);

      const subs = value<{ meta?: { total?: number }; data: unknown[] }>(2);
      if (subs) setSubTotal(subs.meta?.total ?? subs.data.length);

      const msgs = value<{ meta?: { total?: number }; data: unknown[] }>(3);
      if (msgs) setMsgTotal(msgs.meta?.total ?? msgs.data.length);

      const vols = value<{ meta?: { total?: number }; data: unknown[] }>(4);
      if (vols) setVolTotal(vols.meta?.total ?? vols.data.length);

      const apps = value<{ meta?: { total?: number }; data: unknown[] }>(5);
      if (apps) setPendingApps(apps.meta?.total ?? apps.data.length);

      const due = value<{ meta?: { total?: number }; data: unknown[] }>(6);
      if (due) setAwaitingPayment(due.meta?.total ?? due.data.length);

      const wait = value<{ meta?: { total?: number }; data: unknown[] }>(7);
      if (wait) setWaitlisted(wait.meta?.total ?? wait.data.length);

      const conf = value<{ meta?: { total?: number }; data: unknown[] }>(8);
      if (conf) setConfirmedVendors(conf.meta?.total ?? conf.data.length);

      const profiles = value<{ meta?: { total?: number }; data: unknown[] }>(9);
      if (profiles) setVendorCount(profiles.meta?.total ?? profiles.data.length);

      /* Naira only, and never summed across currencies — the API groups by
         currency precisely because a combined total would be meaningless. */
      const pay = value<{
        data: Record<string, { confirmed_total: number }>;
      }>(10);
      if (pay) setPaymentsNgn(pay.data?.NGN?.confirmed_total ?? 0);

      const don = value<{
        data: { currency: string; status: string; count: number; total: number }[];
      }>(11);
      if (don) {
        const rows = don.data ?? [];
        const sum = (status: string) =>
          rows
            .filter((r) => r.currency === "NGN" && r.status === status)
            .reduce((t, r) => t + Number(r.total ?? 0), 0);
        setDonationsNgn(sum("confirmed"));
        setPledged(rows.filter((r) => r.status === "pledged").reduce((t, r) => t + r.count, 0));
      }

      const ess = value<{ data: EssentialsDashboard }>(12);
      if (ess) setShop(ess.data);

      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, []);

  // Published/draft are counted from the loaded page, so they only tell the
  // whole story while every event fits on one. Show them as a split of the
  // real total when it doesn't, rather than quietly undercounting.
  const total = eventTotal ?? events.length;
  const partial = events.length < total;
  const published = events.filter((e) => e.is_published).length;
  // Counted from the loaded page like published/drafts above, and subject to
  // the same caveat when the list is paginated.
  const vendorEvents = events.filter((e) => e.accepts_vendor_applications).length;
  const drafts = events.length - published;

  const money = (n: number | null) =>
    n === null ? "—" : `₦${Math.round(n).toLocaleString()}`;
  const count = (n: number | null) => (n === null ? "—" : n);

  /* Grouped rather than one long row of tiles: the dashboard is a summary of
     the whole portal, and an unlabelled grid of ten numbers is a worse summary
     than four small labelled ones. Tone means something — green is money in or
     work finished, amber is a queue waiting on somebody. */
  const groups: { title: string; stats: Stat[] }[] = [
    {
      title: "Events",
      stats: [
        {
          label: "Total events",
          value: count(eventTotal),
          href: "/admin/events",
          icon: "bi-calendar-event",
          tone: "is-brand",
          detail: {
            description:
              "Every event ever created, published or not. Drafts are invisible to the public until you publish them.",
            rows: [
              { label: "Published", value: published, href: "/admin/events" },
              { label: "Drafts", value: drafts, href: "/admin/events", muted: drafts === 0 },
              {
                label: "Taking vendor applications",
                value: vendorEvents,
                href: "/admin/vendor-applications",
                muted: vendorEvents === 0,
              },
            ],
            href: "/admin/events",
            hrefLabel: "Manage events",
          },
        },
        {
          label: partial ? `Published (of ${events.length})` : "Published",
          value: published,
          href: "/admin/events",
          icon: "bi-check-circle",
          tone: "is-good",
          detail: {
            description:
              "Published events are live on the public site. Publishing is also what makes a vendor application page exist at all.",
            rows: [
              { label: "Published", value: published, href: "/admin/events" },
              { label: "Drafts", value: drafts, href: "/admin/events", muted: drafts === 0 },
            ],
            href: "/admin/events",
            hrefLabel: "Manage events",
          },
        },
        {
          label: partial ? `Drafts (of ${events.length})` : "Drafts",
          value: drafts,
          href: "/admin/events",
          icon: "bi-pencil-square",
          tone: drafts > 0 ? "is-warn" : undefined,
          detail: {
            description:
              "Not visible to anybody yet. A draft event has no public page, takes no registrations and accepts no vendor applications.",
            rows: [
              { label: "Drafts", value: drafts, href: "/admin/events", muted: drafts === 0 },
              { label: "Published", value: published, href: "/admin/events" },
            ],
            href: "/admin/events",
            hrefLabel: "Manage events",
          },
        },
        {
          label: "Registrations",
          value: count(regTotal),
          href: "/admin/registrations",
          icon: "bi-people",
          tone: "is-brand",
          detail: {
            description:
              "Guest registrations across every event. This counts people who signed up, not people who turned up — arrivals are recorded at check-in.",
            rows: [
              { label: "All registrations", value: count(regTotal), href: "/admin/registrations" },
              { label: "Volunteers", value: count(volTotal), href: "/admin/volunteers", muted: (volTotal ?? 0) === 0 },
            ],
            href: "/admin/registrations",
            hrefLabel: "View registrations",
          },
        },
      ],
    },
    {
      title: "Koje Essentials",
      stats: [
        {
          label: "Paid today",
          value: count(shop?.today.orders ?? null),
          href: "/admin/essentials/orders",
          icon: "bi-bag-check",
          tone: "is-brand",
          note: shop ? money(shop.today.total) : undefined,
          detail: {
            description:
              "Shop orders paid since midnight, Lagos time. Orders started but not paid are never counted.",
            rows: [
              { label: "Orders paid today", value: count(shop?.today.orders ?? null), href: "/admin/essentials/orders" },
              { label: "Money in today", value: money(shop?.today.total ?? null), href: "/admin/essentials/orders" },
            ],
            href: "/admin/essentials/orders",
            hrefLabel: "View orders",
          },
        },
        {
          label: "Takings this month",
          value: money(shop?.month.total ?? null),
          href: "/admin/essentials/orders",
          icon: "bi-cash-stack",
          tone: "is-good",
          note: shop ? `${shop.month.orders} order${shop.month.orders === 1 ? "" : "s"}` : undefined,
          detail: {
            description:
              "Shop payments confirmed by the payment provider since the 1st of the month, Lagos time. Refunded orders are left out.",
            rows: [
              { label: "Confirmed, NGN", value: money(shop?.month.total ?? null), href: "/admin/essentials/orders" },
              { label: "Orders paid", value: count(shop?.month.orders ?? null), href: "/admin/essentials/orders" },
            ],
            href: "/admin/essentials/orders",
            hrefLabel: "View orders",
          },
        },
        {
          label: "To pack",
          value: count(shop?.to_pack ?? null),
          href: "/admin/essentials/orders?status=paid",
          icon: "bi-box-seam",
          tone: (shop?.to_pack ?? 0) > 0 ? "is-warn" : undefined,
          note: (shop?.to_pack ?? 0) > 0 ? "Paid, waiting to be packed" : undefined,
          detail: {
            description: "Paid orders nobody has packed yet.",
            rows: [
              {
                label: "Waiting to be packed",
                value: count(shop?.to_pack ?? null),
                href: "/admin/essentials/orders?status=paid",
                muted: (shop?.to_pack ?? 0) === 0,
              },
              {
                label: "Needs attention",
                value: count(shop?.attention ?? null),
                href: "/admin/essentials/orders?attention=1",
                muted: (shop?.attention ?? 0) === 0,
              },
            ],
            href: "/admin/essentials/orders?status=paid",
            hrefLabel: "Start packing",
          },
        },
        {
          label: "Needs attention",
          value: count(shop?.attention ?? null),
          href: "/admin/essentials/orders?attention=1",
          icon: "bi-exclamation-triangle",
          tone: (shop?.attention ?? 0) > 0 ? "is-warn" : undefined,
          note: (shop?.attention ?? 0) > 0 ? "Check these first" : undefined,
          detail: {
            description:
              "Orders the system flagged: an item ran out after payment, money arrived after the order was cancelled, or a discount code went past its limit.",
            rows: [
              {
                label: "Flagged orders",
                value: count(shop?.attention ?? null),
                href: "/admin/essentials/orders?attention=1",
                muted: (shop?.attention ?? 0) === 0,
              },
            ],
            href: "/admin/essentials/orders?attention=1",
            hrefLabel: "View flagged orders",
          },
        },
        {
          label: "Low stock",
          value: shop ? shop.low_stock.low + shop.low_stock.out : "—",
          href: "/admin/essentials/products",
          icon: "bi-boxes",
          tone: shop && shop.low_stock.low + shop.low_stock.out > 0 ? "is-warn" : undefined,
          note: shop && shop.low_stock.out > 0 ? `${shop.low_stock.out} sold out` : undefined,
          detail: {
            description: shop
              ? `Sizes on the shop with ${shop.low_stock_threshold} or fewer left, sold out first. Change the number in Store Settings.`
              : "Sizes running low on the shop.",
            rows: shop?.low_stock.items.length
              ? [
                  ...shop.low_stock.items.slice(0, LOW_STOCK_ROWS).map((v) => ({
                    label: [v.product, v.color, `Size ${v.size}`].filter(Boolean).join(" · "),
                    value: v.stock === 0 ? "Sold out" : `${v.stock} left`,
                    href: `/admin/essentials/products/${v.slug}`,
                  })),
                  ...(shop.low_stock.low + shop.low_stock.out > LOW_STOCK_ROWS
                    ? [
                        {
                          label: `And ${shop.low_stock.low + shop.low_stock.out - LOW_STOCK_ROWS} more`,
                          value: "→",
                          href: "/admin/essentials/products",
                        },
                      ]
                    : []),
                ]
              : [{ label: "Nothing running low", value: 0, muted: true }],
            href: "/admin/essentials/products",
            hrefLabel: "Manage stock",
          },
        },
      ],
    },
    {
      title: "Vendors",
      stats: [
        {
          label: "Awaiting review",
          value: count(pendingApps),
          href: "/admin/vendor-applications",
          icon: "bi-inbox",
          tone: (pendingApps ?? 0) > 0 ? "is-warn" : undefined,
          note: (pendingApps ?? 0) > 0 ? "Needs a decision" : undefined,
          detail: {
            description:
              "Applications a vendor has submitted and nobody has decided on yet. Each one is holding a stall slot until you accept, waitlist or decline it.",
            rows: [
              {
                label: "Submitted, not opened",
                value: count(pendingApps),
                href: "/admin/vendor-applications?status=submitted",
                muted: (pendingApps ?? 0) === 0,
              },
              {
                label: "Accepted, fee unpaid",
                value: count(awaitingPayment),
                href: "/admin/vendor-applications?status=awaiting_payment",
                muted: (awaitingPayment ?? 0) === 0,
                note: "Chase these before the deadline",
              },
              {
                label: "Waitlisted",
                value: count(waitlisted),
                href: "/admin/vendor-applications?status=waitlisted",
                muted: (waitlisted ?? 0) === 0,
              },
            ],
            href: "/admin/vendor-applications",
            hrefLabel: "Review applications",
          },
        },
        {
          label: "Businesses",
          value: count(vendorCount),
          href: "/admin/vendors",
          icon: "bi-shop",
          tone: "is-brand",
          detail: {
            description:
              "Businesses with a profile on the platform. One person can run more than one, so this is not a count of people.",
            rows: [
              { label: "All businesses", value: count(vendorCount), href: "/admin/vendors" },
              {
                label: "Confirmed for an event",
                value: count(confirmedVendors),
                href: "/admin/vendor-applications?status=confirmed",
                muted: (confirmedVendors ?? 0) === 0,
              },
            ],
            href: "/admin/vendors",
            hrefLabel: "View businesses",
          },
        },
        {
          label: "Stall payments",
          value: money(paymentsNgn),
          href: "/admin/payments",
          icon: "bi-credit-card",
          tone: "is-good",
          note: "Confirmed, NGN",
          detail: {
            description:
              "Money actually received for stalls, verified by the payment provider or recorded by an admin who saw the transfer land. Naira only — currencies are never added together.",
            rows: [
              { label: "Confirmed, NGN", value: money(paymentsNgn), href: "/admin/payments" },
              {
                label: "Still owed",
                value: count(awaitingPayment),
                href: "/admin/vendor-applications?status=awaiting_payment",
                muted: (awaitingPayment ?? 0) === 0,
                note: "Accepted vendors who have not paid",
              },
            ],
            href: "/admin/payments",
            hrefLabel: "View payments",
          },
        },
      ],
    },
    {
      title: "Giving",
      stats: [
        {
          label: "Donations",
          value: money(donationsNgn),
          href: "/admin/donations",
          icon: "bi-heart",
          tone: "is-good",
          note: "Confirmed, NGN",
          detail: {
            description:
              "Donations an admin has confirmed against the bank. Pledges are counted separately and are never presented as money received.",
            rows: [
              { label: "Confirmed, NGN", value: money(donationsNgn), href: "/admin/donations" },
              {
                label: "Pledged, unconfirmed",
                value: count(pledged),
                href: "/admin/donations",
                muted: (pledged ?? 0) === 0,
                note: "Self-reported, not verified",
              },
            ],
            href: "/admin/donations",
            hrefLabel: "View donations",
          },
        },
        {
          label: "Unconfirmed pledges",
          value: count(pledged),
          href: "/admin/donations",
          icon: "bi-hourglass-split",
          tone: (pledged ?? 0) > 0 ? "is-warn" : undefined,
          note: (pledged ?? 0) > 0 ? "Match against your bank" : undefined,
          detail: {
            description:
              "Somebody said they would give. Nobody has checked the bank yet. Confirm each one against a real transfer before counting it as income.",
            rows: [
              {
                label: "Awaiting confirmation",
                value: count(pledged),
                href: "/admin/donations",
                muted: (pledged ?? 0) === 0,
              },
              { label: "Already confirmed, NGN", value: money(donationsNgn), href: "/admin/donations" },
            ],
            href: "/admin/donations",
            hrefLabel: "Confirm pledges",
          },
        },
      ],
    },
    {
      title: "Audience",
      stats: [
        {
          label: "Subscribers",
          value: count(subTotal),
          href: "/admin/newsletter",
          icon: "bi-envelope-paper",
          tone: "is-brand",
          detail: {
            description:
              "People who asked for the newsletter. Anyone who unsubscribes is suppressed from every campaign automatically, whatever list they appear on.",
            rows: [
              { label: "Subscribers", value: count(subTotal), href: "/admin/newsletter" },
              { label: "Send a campaign", value: "→", href: "/admin/campaigns/new" },
            ],
            href: "/admin/newsletter",
            hrefLabel: "Manage subscribers",
          },
        },
        {
          label: "Volunteers",
          value: count(volTotal),
          href: "/admin/volunteers",
          icon: "bi-person-raised-hand",
          detail: {
            description:
              "Volunteer applications across every event. Volunteering is not an account role — the same person may also be a donor or a guest.",
            rows: [{ label: "All applications", value: count(volTotal), href: "/admin/volunteers" }],
            href: "/admin/volunteers",
            hrefLabel: "View volunteers",
          },
        },
        {
          label: "Messages",
          value: count(msgTotal),
          href: "/admin/messages",
          icon: "bi-chat-left-text",
          detail: {
            description: "Everything sent through the contact form on the public site.",
            rows: [{ label: "All messages", value: count(msgTotal), href: "/admin/messages" }],
            href: "/admin/messages",
            hrefLabel: "Read messages",
          },
        },
      ],
    },
  ];

  return (
    <>
      <div className="koje-page-head">
        {/* No page title here — the header bar already names the page, and
            repeating it pushed the real content down for nothing. */}
        <div>
          <h1 className="koje-page-welcome">
            {user?.name ? `Welcome back, ${user.name.split(" ")[0]}.` : "Welcome back."}
          </h1>
        </div>
        <Link href="/admin/events/new" className="ul-btn ul-btn--sm">
          <i className="bi bi-plus-lg" /> Create Event
        </Link>
      </div>

      {loading ? (
        <div className="koje-panel">Loading…</div>
      ) : (
        <>
          {groups.map((group) => (
            <section className="koje-stat-group" key={group.title}>
              <h2 className="koje-stat-group-title">{group.title}</h2>
              <div className="koje-stats">
                {group.stats.map((s) => (
                  <button
                    type="button"
                    className="koje-stat"
                    key={`${group.title}-${s.label}`}
                    onClick={() =>
                      setOpen(
                        s.detail
                          ? {
                              ...s.detail,
                              title: s.label,
                              value: s.value,
                              icon: s.icon,
                              tone: s.tone,
                            }
                          : null
                      )
                    }
                  >
                    <span className={`koje-stat-icon ${s.tone ?? ""}`} aria-hidden="true">
                      <i className={`bi ${s.icon}`} />
                    </span>
                    <span className="koje-stat-body">
                      <span className="koje-stat-value">{s.value}</span>
                      <span className="koje-stat-label">{s.label}</span>
                      {s.note && <span className="koje-stat-note">{s.note}</span>}
                    </span>
                  </button>
                ))}
              </div>
            </section>
          ))}
        </>
      )}

      <StatDetailModal detail={open} onClose={() => setOpen(null)} />
    </>
  );
}

export default function AdminDashboardPage() {
  return (
    <AdminShell>
      <DashboardContent />
    </AdminShell>
  );
}
