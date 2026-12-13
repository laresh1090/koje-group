"use client"

import Image from 'next/image'
import { SeasonEmblem, logoWrapClass } from '@/components/layout/festive/festive'
import MainNav from '@/components/layout/mainNav'
import SocialLinks from '@/components/layout/socialLinks'
import NavLink from '@/utils/navLink'
import { usePathname } from 'next/navigation'
import { isInitiativePath, isOriginalsPath, ORIGINALS_PATH } from '@/utils/sitePath'

const Sidebar = () => {
  const pathname = usePathname()
  const initiative = isInitiativePath(pathname)
  const originals = isOriginalsPath(pathname)

  return (
    <>
    <div className="ul-sidebar">
        {/* <!-- header --> */}
        <div className="ul-sidebar-header">
            <div className="ul-sidebar-header-logo">
                <NavLink href={originals ? ORIGINALS_PATH : "/"}>
                    <span className={logoWrapClass}>
                    <Image
                        src={initiative ? "/images/initiative-logo.png" : "/assets/img/k-logo.png"}
                        alt={initiative ? "Koje Initiative" : "Koje Group"}
                        className="logo"
                        width={1931}
                        height={272}
                        style={{ width: "clamp(120px, 40vw, 160px)", height: "auto" }}
                    />
                    <SeasonEmblem />
                    </span>
                </NavLink>
            </div>
            {/* <!-- sidebar closer --> */}
            <button className="ul-sidebar-closer"><i className="flaticon-close"></i></button>
        </div>

        {/* Mobile copy of the primary nav. Rendered here rather than moved from
            the header at runtime — relocating a React-owned node caused a
            hydration mismatch and a full-page reload loop. */}
        <div className="ul-sidebar-header-nav-wrapper d-block d-lg-none">
            <MainNav />
        </div>


        {/* <!-- sidebar footer --> */}
        <div className="ul-sidebar-footer">
            <span className="ul-sidebar-footer-title">Follow us</span>

            <div className="ul-sidebar-footer-social">
                <SocialLinks />
            </div>
        </div>
    </div>    
    </>
  )
}

export default Sidebar