"use client";

import Link from "@/components/layout/siteLink";
import { Modal } from "react-bootstrap";
import { useEventActions } from "./eventActionsContext";

type Props = {
  slug: string;
  title: string;
};

/**
 * Sends people to the volunteer form rather than duplicating it.
 *
 * This modal used to carry its own copy of the questions with the option lists
 * hardcoded in the frontend. That stopped being tenable once the admin could
 * edit those questions: the modal would happily go on asking the old ones. The
 * single source of truth is now the form definition, rendered by the wizard at
 * /volunteer, and `?event=` pre-selects this event there.
 */
export default function EventVolunteerModal({ slug, title }: Props) {
  const { panel, close } = useEventActions();

  return (
    <Modal show={panel === "volunteer"} onHide={close} centered>
      <Modal.Body className="ul-event-modal-body">
        <button
          type="button"
          className="ul-event-modal-close"
          aria-label="Close"
          onClick={close}
        >
          <i className="bi bi-x-lg" />
        </button>

        <div className="ul-modal-lead">
          <div className="icon">
            <i className="bi bi-people-fill" />
          </div>
          <h3 className="ul-event-modal-title">Volunteer for {title}</h3>
          <p className="ul-event-modal-subtitle">
            Our events run on people who give their time. The form takes a
            couple of minutes — tell us how you&apos;d like to help and
            we&apos;ll be in touch when something fits.
          </p>

          <Link
            href={`/volunteer?event=${encodeURIComponent(slug)}`}
            className="ul-btn"
            onClick={close}
          >
            <i className="flaticon-fast-forward-double-right-arrows-symbol" />
            Start the Application
          </Link>
        </div>
      </Modal.Body>
    </Modal>
  );
}
