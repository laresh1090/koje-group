import Link from "@/components/layout/siteLink";

type Cta1Items = {
  title : string;
  description : string[];
  lists? : string[];
  link : string;
  left : boolean;
  /** Background photo; falls back to the stylesheet's default. */
  image? : string;
  btnText? : string;
}

type Cta1Props = {
  items : Cta1Items[];
  /** Black overlay on every block instead of the default purple/black pair. */
  darkOverlay? : boolean;
}

export const Cta1 = ({ items, darkOverlay = false }: Cta1Props) => {
  return (
    <div className="row row-cols-md-2 row-cols-1 g-0">
            {
                items.map((item, index)=>(
                <div className="col" key={index}>
                    <div
                      className={`ul-volunteer-block ${darkOverlay ? "ul-volunteer-block--dark" : item.left ? "" : "ul-donate-form-wrapper-2"}`}
                      style={item.image ? { backgroundImage: `url(${item.image})` } : undefined}
                    >
                      <h2 className="ul-volunteer-title">{item.title}</h2>
                        {item.description.map((desc, descIndex) => (
                                <p className="ul-volunteer-descr text-md" key={descIndex}><b>{desc}</b></p>
                            ))}
                        {item.lists && item.lists.length > 0 && (
                          <ul className="ul-volunteer-list">
                            {item.lists.map((listItem, listIndex) => (
                                  <li key={listIndex}><b>{listItem}</b></li>
                              ))}
                          </ul>
                        )}
                        <Link href={item.link} className="ul-btn"><i className="flaticon-fast-forward-double-right-arrows-symbol"></i> {item.btnText ?? "Check Our Collection"}</Link>
                    </div>
                </div>

        ))
    }
    </div>
  )
}
