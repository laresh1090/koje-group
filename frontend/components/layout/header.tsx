"use client"

import NavLink from '@/utils/navLink'
import Link from 'next/link'
import MainNav from '@/components/layout/mainNav'
import { isEssentialsPath, isInitiativePath, isOriginalsPath, ESSENTIALS_PATH, ORIGINALS_PATH, toSiteHref } from '@/utils/sitePath'
import CartButton from '@/components/guest/essentials/cartButton'
import WishlistButton from '@/components/guest/essentials/wishlistButton'
import { SHOP_HREF } from '@/data/essentials'
import { usePathname } from 'next/navigation'
import { SeasonEmblem, logoWrapClass } from '@/components/layout/festive/festive'


const Header = () => {
  const pathname = usePathname()
  const initiative = isInitiativePath(pathname)

  const logo = initiative ? '/images/initiative-logo.png' : '/assets/img/k-logo.png'
  const originals = isOriginalsPath(pathname)
  const essentials = isEssentialsPath(pathname)
  const headerBtnText = initiative ? 'Get Involved' : originals ? 'Start Your Order' : essentials ? 'Shop Now' : 'Upcoming Events'
  const headerBtnLink = originals ? `${ORIGINALS_PATH}/collections` : essentials ? SHOP_HREF : toSiteHref(initiative ? '/media-and-impacts' : '/events', pathname)
  // Inside an arm (Originals, Essentials) the logo returns to that arm's home, not the group site.
  const homeLink = originals ? ORIGINALS_PATH : essentials ? ESSENTIALS_PATH : '/'

  return (    
    <header className="ul-header ul-header-2">
        <div className="ul-header-bottom to-be-sticky">
            <div className="ul-header-bottom-wrapper ul-header-container">
                <div className="logo-container">
                    <NavLink href={homeLink} className="d-inline-block">
                        <span className={logoWrapClass}><img src={logo} alt="logo" className="logo" /><SeasonEmblem /></span>
                    </NavLink>
                </div>

                {/* <!-- header nav (desktop copy; the sidebar renders its own) --> */}
                <div className="ul-header-nav-wrapper d-none d-lg-block">
                    <MainNav />
                </div>

                {/* <!-- actions --> */}
                <div className="ul-header-actions">
                    {/* <button className="ul-header-search-opener"><i className="flaticon-search"></i></button> */}
                    {essentials && <WishlistButton />}
                    {essentials && <CartButton />}
                    <Link href={headerBtnLink} className="ul-btn d-sm-inline-flex d-none"><i className="flaticon-fast-forward-double-right-arrows-symbol"></i> {headerBtnText} </Link>
                    <button className="ul-header-sidebar-opener d-lg-none d-inline-flex"><i className="flaticon-menu"></i></button>
                </div>
            </div>
        </div>
    </header>    
  )
}

export default Header