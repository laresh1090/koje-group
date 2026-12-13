"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ApiError,
  vendor,
  vendorInfo,
  type FormAnswerPayload,
  type VendorInfo,
  type VendorProfile,
} from "@/utils/api";
import { successToast } from "@/utils/alert";
import { formatFee } from "@/utils/vendorStatus";
import FormWizard from "./formWizard";

/**
 * Applying to an edition, in three moves: pick the business, pick the stall,
 * answer this edition's questions.
 *
 * The questions come from the vendor_application form definition and are
 * rendered by the existing FormWizard — there is deliberately no second wizard.
 * Adding a question in the admin builder makes it appear here with no deploy.
 */
export default function VendorApply({ eventSlug }: { eventSlug: string }) {
  const router = useRouter();

  const [info, setInfo] = useState<VendorInfo | null>(null);
  const [profiles, setProfiles] = useState<VendorProfile[]>([]);
  const [profileId, setProfileId] = useState<number | null>(null);
  const [stallTypeId, setStallTypeId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    Promise.all([vendorInfo(eventSlug), vendor.profiles.list()])
      .then(([i, p]) => {
        if (cancelled) return;
        setInfo(i.data);
        setProfiles(p.data);
        // One business is the common case — preselect it rather than asking a
        // question with a single possible answer.
        if (p.data.length === 1) setProfileId(p.data[0].id);
      })
      .catch((e) => {
        if (!cancelled) {
          setError(
            e instanceof ApiError
              ? e.message
              : "We could not load this application."
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [eventSlug]);

  /**
   * Creates the application and submits it in one go.
   *
   * The draft/submit split exists on the backend so an application can be saved
   * half-finished; this flow completes it in one sitting, so it does both. A
   * failure at submit still leaves the draft, which is the point of the split.
   */
  const apply = async (answers: FormAnswerPayload) => {
    if (!info || !profileId) return;

    const created = await vendor.applications.create({
      event_id: info.event.id,
      vendor_profile_id: profileId,
      requested_stall_type_id: stallTypeId,
      answers,
    });

    await vendor.applications.submit(created.data.id);
    successToast("Application submitted");

    router.push(`/vendor/applications/${created.data.id}`);
  };

  if (loading) {
    return (
      <section className="ul-section-spacing">
        <div className="ul-container">
          <p>Loading…</p>
        </div>
      </section>
    );
  }

  if (error || !info) {
    return (
      <section className="ul-section-spacing">
        <div className="ul-container">
          <div className="alert alert-danger">
            {error ?? "This edition is not available."}
          </div>
        </div>
      </section>
    );
  }

  if (!info.accepts_applications) {
    return (
      <section className="ul-section-spacing">
        <div className="ul-container">
          <div className="ul-vendor-card">
            <h2 className="ul-section-title">Applications are closed</h2>
            <p>
              {info.closed_reason === "not_open"
                ? "Applications for this edition have not opened yet."
                : "This edition is no longer taking vendor applications."}
            </p>
            <Link href="/vendors" className="ul-btn">
              Back to vendor information
            </Link>
          </div>
        </div>
      </section>
    );
  }

  // No business yet: a profile has to exist before there is anything to apply
  // with, and creating one mid-wizard would lose the answers.
  if (profiles.length === 0) {
    return (
      <section className="ul-section-spacing">
        <div className="ul-container">
          <div className="ul-vendor-card">
            <h2 className="ul-section-title">First, tell us about your business</h2>
            <p>
              Your business details stay with you and are reused for every future
              edition, so this is a one-time step.
            </p>
            <Link href="/vendor/profiles/new" className="ul-btn">
              Create your business profile
            </Link>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="ul-section-spacing">
      <div className="ul-container">
        <div className="ul-section-heading">
          <div>
            <span className="ul-section-sub-title">Apply</span>
            <h2 className="ul-section-title">{info.event.title}</h2>
          </div>
        </div>

        {/* Which business is applying. Only asked when there is a real choice. */}
        {profiles.length > 1 && (
          <div className="ul-vendor-card mb-4">
            <h3 className="ul-service-title mb-3">Which business is applying?</h3>
            <div className="row row-cols-md-2 row-cols-1 ul-bs-row gy-3">
              {profiles.map((p) => (
                <div className="col" key={p.id}>
                  <label
                    className={
                      "ul-vendor-card w-100" +
                      (profileId === p.id ? " ul-vendor-card--accent" : "")
                    }
                    style={{ cursor: "pointer" }}
                  >
                    <input
                      type="radio"
                      name="vendor-profile"
                      className="me-2"
                      checked={profileId === p.id}
                      onChange={() => setProfileId(p.id)}
                    />
                    <strong>{p.business_name}</strong>
                    <span className="ul-vendor-due d-block">
                      {p.category ?? "Uncategorised"}
                    </span>
                  </label>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Which stall they want. A request, not a decision — admin assigns the
            final tier, and the fee is quoted from that. */}
        {info.stall_types.length > 0 && (
          <div className="ul-vendor-card mb-4">
            <h3 className="ul-service-title mb-1">Which stall would you like?</h3>
            <p className="ul-vendor-due mb-3">
              This is a request. We confirm your stall and your exact fee when we
              accept your application.
            </p>

            <div className="row row-cols-md-3 row-cols-1 ul-bs-row gy-3">
              {info.stall_types.map((tier) => (
                <div className="col" key={tier.id}>
                  <label
                    className={
                      "ul-vendor-card w-100" +
                      (stallTypeId === tier.id ? " ul-vendor-card--accent" : "") +
                      (tier.has_room ? "" : " ul-vendor-locked")
                    }
                    style={{ cursor: tier.has_room ? "pointer" : "default" }}
                  >
                    <input
                      type="radio"
                      name="stall-type"
                      className="me-2"
                      disabled={!tier.has_room}
                      checked={stallTypeId === tier.id}
                      onChange={() => setStallTypeId(tier.id)}
                    />
                    <strong>{tier.name}</strong>
                    <span className="ul-vendor-fee d-block">
                      {formatFee(tier.amount, tier.currency)}
                    </span>
                    {tier.description && (
                      <span className="ul-vendor-due d-block">
                        {tier.description}
                      </span>
                    )}
                    {!tier.has_room && (
                      <span className="ul-vendor-lock-reason">Fully booked</span>
                    )}
                  </label>
                </div>
              ))}
            </div>
          </div>
        )}

        {!profileId ? (
          <div className="ul-vendor-card">
            <p className="mb-0">
              Choose which business is applying to continue.
            </p>
          </div>
        ) : (
          <div className="ul-wz-page">
            {/* The per-edition questions, straight from the form builder. */}
            <FormWizard
              formKey="vendor_application"
              eventSlug={eventSlug}
              eventTitle={info.event.title}
              onSubmit={apply}
              submitLabel="Submit application"
            />
          </div>
        )}
      </div>
    </section>
  );
}
