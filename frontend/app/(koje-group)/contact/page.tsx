import BreadCrumbs from "@/components/guest/breadCrumbs";
import ContactForm from "@/components/guest/contactForm";

export const metadata = {
  title: "Contact Us | Koje Group",
  description: "Get in touch with Koje Group — phone, email, and office address.",
};

/** Office contact details, rendered as the compact left rail of the card. */
const details = [
  {
    icon: "flaticon-phone-call",
    title: "Phone number",
    value: "+234 814 879 4467",
    href: "tel:+2348148794467",
  },
  {
    icon: "flaticon-comment",
    title: "Email address",
    value: "info@kojegroup.com",
    href: "mailto:info@kojegroup.com",
  },
  {
    icon: "flaticon-location",
    title: "Office address",
    value: "2, Oluwakemi street, Akowonjo, Lagos, Nigeria",
  },
];

const Contact = () => {
  return (
    <main>
      <BreadCrumbs title="Contact Us" />

      {/* Details and form share one card so the page reads as a single block
          instead of three floating tiles above a lot of empty space. */}
      <section className="ul-section-spacing">
        <div className="ul-container">
          <div className="ul-section-heading justify-content-center text-center">
            <div>
              <span className="ul-section-sub-title">Contact us</span>
              <h2 className="ul-section-title">Feel Free To Write Us Anytime</h2>
              <p className="ul-section-descr" style={{ maxWidth: 620, margin: "0 auto" }}>
                Questions about an event, a partnership, or a bulk order? Send us
                a message and our team will get back to you within one business day.
              </p>
            </div>
          </div>

          <div className="ul-contact-panel">
            <aside className="ul-contact-panel-aside">
              <h3 className="ul-contact-panel-title">Reach us directly</h3>

              <ul className="ul-contact-detail-list">
                {details.map((d) => (
                  <li key={d.title}>
                    <span className="icon">
                      <i className={d.icon} />
                    </span>
                    <span className="txt">
                      <span className="title">{d.title}</span>
                      {d.href ? (
                        <a href={d.href}>{d.value}</a>
                      ) : (
                        <span className="descr">{d.value}</span>
                      )}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="ul-contact-hours">
                <span className="title">Office hours</span>
                <p>Monday – Friday, 9:00am – 5:00pm (WAT)</p>
                <p>Saturday, 10:00am – 2:00pm</p>
              </div>
            </aside>

            <div className="ul-contact-panel-form">
              <ContactForm />
            </div>
          </div>
        </div>
      </section>
    </main>
  );
};

export default Contact;
