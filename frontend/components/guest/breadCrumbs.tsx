import Link from "@/components/layout/siteLink";

type BreadCrumbProps = {
    title : string;
    /** Optional action rendered on the right of the breadcrumb bar
     *  (e.g. the "Register" button on the event details page only). */
    action?: React.ReactNode;
    /** Hide the "Home / title" nav links (used on the event details page,
     *  which keeps only the Register button). Defaults to false. */
    hideNav?: boolean;
    /** Background photo. Every inner page uses the same one (the Koje Group
     *  hero, /images/i/k010.jpg, set in globals.css), so pass this only for a
     *  deliberate exception. */
    image?: string;
}


export default function BreadCrumbs({title, action, hideNav = false, image}: BreadCrumbProps) {
    return (
        <section
            className="ul-breadcrumb ul-section-spacing"
            style={image ? { backgroundImage: `url(${image})` } : undefined}
        >
            <div className="ul-container">
                <h2 className="ul-breadcrumb-title">{title}</h2>
                {!hideNav && (
                    <ul className="ul-breadcrumb-nav">
                        <li><Link href="/">Home</Link></li>
                        <li><span className="separator"><i className="flaticon-right"></i></span></li>
                        <li>{title}</li>
                    </ul>
                )}
                {action}
            </div>
        </section>
    )

}
