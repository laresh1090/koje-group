import Link from "@/components/layout/siteLink";

import Styles from "./card.module.css";

type cardItems = {
  label : string;
  description : string;
  link : string;
  icon : React.ReactNode;
  image : string;
}

type cardProps = {
  items : cardItems[];
  initiative : boolean;
}

export const Card1 = ({ items, initiative }: cardProps) => {
  return (
    <>   
{initiative ? (
      /* Desktop: every programme on one line (one column per card, max 6). */
      <div className={`row row-cols-lg-${Math.min(Math.max(items.length, 1), 6)} row-cols-2 row-cols-xxs-1 ul-bs-row justify-content-center`}>
      {items.map((item, index)=>(      
        <div className="col d-flex" key={index}>
            <div className="ul-service ul-service--inner ul-service--equal">
                <div className="ul-service-img">
                    <img src={item.image} alt={item.label} />
                </div>
                <div className="ul-service-txt">
                    <h3 className="ul-service-title"><Link href={item.link}>{item.label}</Link></h3>
                    <p className="ul-service-descr">{item.description}</p>
                    <Link href={item.link} className="ul-service-btn"><i className="flaticon-up-right-arrow"></i> View Details</Link>
                </div>
            </div>
        </div>
      ))}
      </div>
    ) : 
  (
    <div className="row row-cols-xl-4 row-cols-lg-2 row-cols-sm-2 row-cols-1 gy-4 justify-content-center">
        {items.map((item, index)=>(
            <div className="col d-flex" key={index}>
                <Link href={item.link} className={Styles.armsCard}>
                    <span className={Styles.armsIcon}>{item.icon}</span>
                    <h3 className={Styles.armsTitle}>{item.label}</h3>
                    <p className={Styles.armsDescr}>{item.description}</p>
                    <span className={Styles.armsLink}>
                        Learn more
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M5 12h14" /><path d="m12 5 7 7-7 7" />
                        </svg>
                    </span>
                </Link>
            </div>
        ))}
    </div>
  )
  }
  </>
  )
}
