type card2Items = {
  image: string
  date: string
  title: string
  description: string
  venue: string
  link: string
  coming: boolean
}

type card2Props = {
  items: card2Items[]
}

export const Card2 = ({ items }: card2Props) => {
  return (
    <div className="ul-events-wrapper">
      <div className="row ul-bs-row row-cols-lg-2 row-cols-1">
        {items.map((item, index) => (
            <div className="col wow animate__fadeInUp" key={index}>
              <div className="ul-event">
                <div className="ul-event-img">
                  <img src={item.image} alt="Event Image" />
                  <span className="date">
                    {item.coming ? 'coming soon' : item.date}
                  </span>
                </div>
                <div className="ul-event-txt">
                  <h3 className="ul-event-title">
                    <a href={item.link}>{item.title}</a>
                  </h3>
                  <p className="ul-event-descr">{item.description}</p>
                  <div className="ul-event-info">
                    <span className="ul-event-info-title">Venue</span>
                    <p className="ul-event-info-descr">{item.venue}</p>
                  </div>
                  <a href={item.link} className="ul-btn">
                    <i className="flaticon-fast-forward-double-right-arrows-symbol" />
                    {item.coming ? 'Event Details' : 'Register Now'}
                  </a>
                </div>
              </div>
            </div>          
            ))}
      </div>
    </div>
  )
}
