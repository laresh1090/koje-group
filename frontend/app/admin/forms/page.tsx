import Link from "next/link";
import AdminShell from "@/components/admin/adminShell";

/**
 * The built-in forms. They are seeded, not created here — the code resolves
 * each by a fixed key, so there is deliberately no "new form" button.
 *
 * `live` is null for a form that has no single public URL: feedback lives at
 * /events/{slug}/feedback, so there is one per event rather than one to link.
 */
const FORMS = [
  {
    key: "event_registration",
    title: "Event Registration",
    blurb:
      "The default questions guests are asked when they register. Any event can have its own version — open the event and choose Registration forms. Name and email cannot be removed.",
    icon: "bi-person-check",
    live: null,
  },
  {
    key: "popup_vendor",
    title: "Pop-up Vendor Registration",
    blurb:
      "The default questions vendors are asked for a pop-up market. Any event can have its own version under Registration forms. Brand name and email stay — vendors pay with them.",
    icon: "bi-shop",
    live: null,
  },
  {
    key: "questionnaire",
    title: "Donor Questionnaire",
    blurb:
      "Sent to donors a day after they give, and linked from the site footer.",
    icon: "bi-clipboard-heart",
    live: "/support/questionnaire",
  },
  {
    key: "volunteer",
    title: "Volunteer Application",
    blurb:
      "Reachable from any event with volunteering switched on, and from the main menu.",
    icon: "bi-person-raised-hand",
    live: "/volunteer",
  },
  {
    key: "feedback",
    title: "Event Feedback",
    blurb:
      "Asked after an event, from its own page. Switch it on per event under Feedback in the event editor.",
    icon: "bi-chat-square-heart",
    live: null,
  },
];

export default function AdminFormsPage() {
  return (
    <AdminShell>
      <div className="ul-admin-card">
        <div className="ul-admin-header">
          <h1>Forms</h1>
        </div>

        <p className="ul-admin-note">
          Edit the questions people are asked, like a Google Form. Rewording a
          question or an option is always safe — answers already collected stay
          attached to it.
        </p>

        <div className="row g-3">
          {FORMS.map((form) => (
            <div className="col-md-6" key={form.key}>
              <div className="ul-form-card">
                <div className="icon">
                  <i className={`bi ${form.icon}`} />
                </div>
                <h3>{form.title}</h3>
                <p>{form.blurb}</p>
                <div className="ul-admin-panel-actions">
                  <Link
                    href={`/admin/forms/${form.key}`}
                    className="ul-btn ul-btn--sm"
                  >
                    <i className="bi bi-pencil" />
                    Edit questions
                  </Link>
                  {form.live && (
                    <a
                      href={form.live}
                      target="_blank"
                      rel="noreferrer"
                      className="ul-btn ul-btn--sm ul-btn--outline"
                    >
                      <i className="bi bi-box-arrow-up-right" />
                      View
                    </a>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </AdminShell>
  );
}
