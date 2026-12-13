"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ApiError, vendor, type VendorProfile } from "@/utils/api";
import { successToast } from "@/utils/alert";

/**
 * Create or edit a business.
 *
 * The field list and markup come from the vendor application form in
 * new/vendors.html (lines 461-603) — same ul-contact-form / form-group
 * structure, same categories. What changed is where the fields live: the
 * durable business details are here, on the permanent profile, while the
 * per-edition questions moved into the form builder. That split is what makes
 * the second application a matter of confirming details.
 */

const CATEGORIES = [
  "Fashion & Accessories",
  "Beauty & Skincare",
  "Food & Beverages",
  "Art & Photography",
  "Home & Lifestyle",
  "Tech & Gadgets",
  "Other",
];

const REGISTRATION_STATUSES = [
  { value: "registered", label: "Registered (CAC)" },
  { value: "in_progress", label: "Registration in progress" },
  { value: "unregistered", label: "Not registered yet" },
];

type Values = Partial<VendorProfile>;

export default function VendorProfileForm({ slug }: { slug?: string }) {
  const router = useRouter();
  const editing = Boolean(slug);

  const [values, setValues] = useState<Values>({});
  const [loading, setLoading] = useState(editing);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!slug) return;

    let cancelled = false;

    vendor.profiles
      .show(slug)
      .then((res) => {
        if (!cancelled) setValues(res.data);
      })
      .catch((e) => {
        if (!cancelled) {
          setError(
            e instanceof ApiError
              ? e.message
              : "We could not load that business."
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [slug]);

  const set = (key: keyof VendorProfile, value: unknown) =>
    setValues((v) => ({ ...v, [key]: value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setFieldErrors({});

    try {
      if (slug) {
        await vendor.profiles.update(slug, values);
      } else {
        await vendor.profiles.create(values);
      }
      successToast("Business profile saved");
      router.push("/vendor");
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.firstError() ?? err.message);
        // Laravel's bag, flattened to one message per field.
        const bag: Record<string, string> = {};
        Object.entries(err.errors ?? {}).forEach(([k, v]) => {
          bag[k] = Array.isArray(v) ? v[0] : String(v);
        });
        setFieldErrors(bag);
      } else {
        setError("We could not save that. Please try again.");
      }
      setSaving(false);
    }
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

  const err = (name: string) =>
    fieldErrors[name] ? (
      <span className="ul-vendor-lock-reason d-block mt-1">
        {fieldErrors[name]}
      </span>
    ) : null;

  return (
    <section className="ul-section-spacing">
      <div className="ul-container">
        <div className="ul-section-heading">
          <div>
            <span className="ul-section-sub-title">Your business</span>
            <h2 className="ul-section-title">
              {editing ? "Edit your business" : "Tell us about your business"}
            </h2>
            <p className="ul-section-descr">
              These details stay with you. Every future edition you apply to
              starts from here, so you only fill this in once.
            </p>
          </div>
        </div>

        {error && (
          <div className="alert alert-danger" role="alert">
            {error}
          </div>
        )}

        <div className="ul-inner-contact-container">
          <form className="ul-contact-form ul-form" onSubmit={submit}>
            <div className="row row-cols-2 row-cols-xxs-1 ul-bs-row">
              <div className="col">
                <div className="form-group">
                  <input
                    type="text"
                    placeholder="Business Name"
                    required
                    value={values.business_name ?? ""}
                    onChange={(e) => set("business_name", e.target.value)}
                  />
                  {err("business_name")}
                </div>
              </div>

              <div className="col">
                <div className="form-group">
                  <input
                    type="text"
                    placeholder="Contact Person"
                    required
                    value={values.contact_name ?? ""}
                    onChange={(e) => set("contact_name", e.target.value)}
                  />
                  {err("contact_name")}
                </div>
              </div>

              <div className="col">
                <div className="form-group">
                  <input
                    type="email"
                    placeholder="Email Address"
                    required
                    value={values.email ?? ""}
                    onChange={(e) => set("email", e.target.value)}
                  />
                  {err("email")}
                </div>
              </div>

              <div className="col">
                <div className="form-group">
                  <input
                    type="tel"
                    placeholder="Phone Number"
                    value={values.phone ?? ""}
                    onChange={(e) => set("phone", e.target.value)}
                  />
                  {err("phone")}
                </div>
              </div>

              <div className="col">
                <div className="form-group">
                  <select
                    required
                    value={values.category ?? ""}
                    onChange={(e) => set("category", e.target.value)}
                  >
                    <option value="" disabled>
                      Business Category
                    </option>
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  {err("category")}
                </div>
              </div>

              <div className="col">
                <div className="form-group">
                  <input
                    type="text"
                    placeholder="Business Location"
                    value={values.location ?? ""}
                    onChange={(e) => set("location", e.target.value)}
                  />
                </div>
              </div>

              <div className="col">
                <div className="form-group">
                  <input
                    type="text"
                    placeholder="Instagram (@yourbrand)"
                    value={values.instagram ?? ""}
                    onChange={(e) => set("instagram", e.target.value)}
                  />
                </div>
              </div>

              <div className="col">
                <div className="form-group">
                  <input
                    type="text"
                    placeholder="TikTok (optional)"
                    value={values.tiktok ?? ""}
                    onChange={(e) => set("tiktok", e.target.value)}
                  />
                </div>
              </div>

              <div className="col">
                <div className="form-group">
                  <input
                    type="url"
                    placeholder="Website URL (optional)"
                    value={values.website ?? ""}
                    onChange={(e) => set("website", e.target.value)}
                  />
                  {err("website")}
                </div>
              </div>

              <div className="col">
                <div className="form-group">
                  <select
                    value={values.registration_status ?? ""}
                    onChange={(e) => set("registration_status", e.target.value)}
                  >
                    <option value="">Business registration status</option>
                    {REGISTRATION_STATUSES.map((s) => (
                      <option key={s.value} value={s.value}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="col">
                <div className="form-group">
                  <input
                    type="number"
                    min={0}
                    placeholder="Years in operation"
                    value={values.years_in_operation ?? ""}
                    onChange={(e) =>
                      set(
                        "years_in_operation",
                        e.target.value === "" ? null : Number(e.target.value)
                      )
                    }
                  />
                </div>
              </div>

              <div className="col">
                <div className="form-group">
                  <input
                    type="number"
                    min={0}
                    placeholder="Number of employees"
                    value={values.employee_count ?? ""}
                    onChange={(e) =>
                      set(
                        "employee_count",
                        e.target.value === "" ? null : Number(e.target.value)
                      )
                    }
                  />
                </div>
              </div>

              <div className="col-12">
                <div className="form-group">
                  <textarea
                    rows={4}
                    placeholder="Tell us about your brand and products"
                    value={values.description ?? ""}
                    onChange={(e) => set("description", e.target.value)}
                  />
                </div>
              </div>

              {/* Consent for the public vendor directory. Off unless asked for,
                  and reversible from this same form. */}
              <div className="col-12">
                <div className="form-group">
                  <label
                    htmlFor="vendor-is-public"
                    className="ul-checkbox-wrapper"
                    style={{ cursor: "pointer" }}
                  >
                    <input
                      type="checkbox"
                      id="vendor-is-public"
                      hidden
                      checked={Boolean(values.is_public)}
                      onChange={(e) => set("is_public", e.target.checked)}
                    />
                    <span className="ul-checkbox">
                      <i className="flaticon-tick" />
                    </span>
                    <span className="ul-checkbox-txt">
                      List my business publicly on the Koje vendor directory.
                      You can turn this off at any time.
                    </span>
                  </label>
                </div>
              </div>

              <div className="col-12">
                <button type="submit" className="ul-btn" disabled={saving}>
                  {saving
                    ? "Saving…"
                    : editing
                      ? "Save changes"
                      : "Create business profile"}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
}
