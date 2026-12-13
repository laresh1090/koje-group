
type wrapperProps = {
    intro : string,
    title : string,
    btnText : string,
}
export const SectionWrapper1 = ({
  items,
  children,
}: {
  items: wrapperProps;
  children: React.ReactNode;
}) => {
  return (    
        <section className="ul-events ul-section-spacing" id="event">
            <div className="ul-container">
                {/* <!-- heading --> */}
                <div className="ul-section-heading align-items-center wow animate__fadeInUp">
                    <div className="left">
                        <span className="ul-section-sub-title">{items.intro}</span>
                        <h2 className="ul-section-title text-white">{items.title}</h2>
                    </div>
                    <a href="events.html" className="ul-btn"><i className="flaticon-fast-forward-double-right-arrows-symbol"></i> {items.btnText}</a>
                </div>
                <>
                {children}
                </>
            </div>
            
            <div className="ul-events-vectors">
                <img src="/assets/img/events-vector-1.png" alt="Events Image" className="vector-1" />
                <img src="/assets/img/events-vector-2.svg" alt="Events Image" className="vector-2" />
            </div>
        </section>       
  )
}
