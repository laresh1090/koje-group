export type Programme = {
  icon: string;
  title: string;
  description: string;
  /** Short "what you get" bullets. */
  details: string[];
  /** Headline figure for this programme, e.g. "42 trained". */
  figure: string;
  figureLabel: string;
};

type Props = {
  programmes: Programme[];
  /** Optional control rendered under the grid — used for the featured
   *  moments button, which needs client state the section itself doesn't. */
  action?: React.ReactNode;
};

/**
 * Everything we run, stated plainly — one block per event type or programme.
 *
 * NOT currently rendered anywhere. It was built for the Media & Impact page,
 * then pulled off it, and is being kept for the Koje Initiative page. Delete
 * it if that page ends up going another way.
 */
export default function ImpactProgrammes({ programmes, action }: Props) {
  return (
    <section className="ul-services ul-section-spacing overflow-hidden koje-band-tint">
      <div className="ul-container">
        <div className="ul-section-heading justify-content-center text-center wow animate__fadeInUp">
          <div>
            <span className="ul-section-sub-title">What We Run</span>
            <h2 className="ul-section-title">Our Events &amp; Programmes</h2>
            <p className="ul-section-descr koje-measure">
              Markets, gatherings and free training — the full list of what Koje
              puts on through the year.
            </p>
          </div>
        </div>

        <div className="row row-cols-lg-3 row-cols-md-2 row-cols-1 gy-4 wow animate__fadeInUp">
          {programmes.map((programme) => (
            <div className="col" key={programme.title}>
              <div className="koje-programme">
                <div className="koje-programme-head">
                  <div className="ul-feature-icon">
                    <i className={programme.icon}></i>
                  </div>
                  <div className="koje-programme-figure">
                    <strong>{programme.figure}</strong>
                    <span>{programme.figureLabel}</span>
                  </div>
                </div>

                <h3 className="koje-programme-title">{programme.title}</h3>
                <p className="koje-programme-descr">{programme.description}</p>

                <ul className="koje-programme-list">
                  {programme.details.map((detail) => (
                    <li key={detail}>
                      <i className="bi bi-check2"></i>
                      <span>{detail}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ))}
        </div>

        {action && <div className="koje-viewall">{action}</div>}
      </div>
    </section>
  );
}
