"use client"

import Link from '@/components/layout/siteLink'
import { usePathname } from 'next/navigation'
import { isInitiativePath } from '@/utils/sitePath'
import React from 'react'
import NewsletterForm from '@/components/layout/newsletterForm'
import SocialLinks from '@/components/layout/socialLinks'

const Footer = () => {
  const initiative = isInitiativePath(usePathname())

  return (
    <>        
    <footer className="ul-footer">
        <div className="ul-footer-top">
            <div className="ul-footer-container">
                <div className="ul-footer-top-contact-infos">
                    {/* <!-- single info --> */}
                    <div className="ul-footer-top-contact-info">
                        {/* <!-- icon --> */}
                        <div className="ul-footer-top-contact-info-icon">
                            <div className="ul-footer-top-contact-info-icon-inner">
                                <i className="flaticon-pin"></i>
                            </div>
                        </div>
                        {/* <!-- txt --> */}
                        <div className="ul-footer-top-contact-info-txt">
                            <span className="ul-footer-top-contact-info-label">Address</span>
                            <h5 className="ul-footer-top-contact-info-address">2, Oluwakemi street, Akowonjo, Lagos, Nigeria</h5>
                        </div>
                    </div>

                    {/* <!-- single info --> */}
                    <div className="ul-footer-top-contact-info">
                        {/* <!-- icon --> */}
                        <div className="ul-footer-top-contact-info-icon">
                            <div className="ul-footer-top-contact-info-icon-inner">
                                <i className="flaticon-email"></i>
                            </div>
                        </div>
                        {/* <!-- txt --> */}
                        <div className="ul-footer-top-contact-info-txt">
                            <span className="ul-footer-top-contact-info-label">Send Email</span>
                            <h5 className="ul-footer-top-contact-info-address"><a href="mailto:info@kojegroup.com">info@kojegroup.com</a></h5>
                        </div>
                    </div>

                    {/* <!-- single info --> */}
                    <div className="ul-footer-top-contact-info">
                        {/* <!-- icon --> */}
                        <div className="ul-footer-top-contact-info-icon">
                            <div className="ul-footer-top-contact-info-icon-inner">
                                <i className="flaticon-telephone-call-1"></i>
                            </div>
                        </div>
                        {/* <!-- txt --> */}
                        <div className="ul-footer-top-contact-info-txt">
                            <span className="ul-footer-top-contact-info-label">Call Emergency</span>
                            <h5 className="ul-footer-top-contact-info-address"><a href="tel:88012365499">+234 814 879 4467</a></h5>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <div className="ul-footer-middle">
            <div className="ul-footer-container">
                <div className="ul-footer-middle-wrapper wow animate__fadeInUp">
                    <div className="ul-footer-about">
                        <Link href="/">
                            {initiative
                                ? <img src="/images/initiative-logo.png" alt="Koje Initiative" className="logo koje-logo-white" />
                                : <img src="/assets/img/k-logo-w.png" alt="Koje Group" className="logo" />}
                        </Link>
                        <p className="ul-footer-about-txt">
                            {initiative
                                ? "We connect creatives, entrepreneurs, and creative businesses to the people, markets, knowledge, and opportunities that can move their ideas forward."
                                : "From fashion and manufacturing to creative enterprise development, we create platforms, products, and experiences that help individuals and organizations grow."}
                        </p>

                        <div className="ul-footer-socials">
                            <SocialLinks />
                        </div>
                    </div>

                    <div className="ul-footer-widget">
                        <h3 className="ul-footer-widget-title">Quick Links</h3>

                        <div className="ul-footer-widget-links">
                            <Link href="/about">About Us</Link>
                            <Link href="/events"> Our Events</Link>                            
                            <Link href="/contact">Contact Us</Link>
                            <Link 
                                href="/admin/login"
                                target="_blank"
                                rel="noopener noreferrer"                            
                            >Admin</Link>
                        </div>
                    </div>

                    <div className="ul-footer-widget ul-footer-recent-posts">
                        <h3 className="ul-footer-widget-title">The Koje Arms</h3>

                        <div className="ul-footer-widget-links">
                            <Link href="/koje-originals">Koje Originals</Link>
                            <Link href="/initiative">Koje Initiative</Link>
                            <Link href="/koje-essentials">Koje Essentials</Link>
                        </div>
                    </div>

                    <div className="ul-footer-widget ul-footer-recent-posts">
                        <h3 className="ul-footer-widget-title">Get Involved</h3>

                        <div className="ul-footer-widget-links">
                            <Link href="/partner">Partner With Us</Link>
                            <Link href="/volunteer">Volunteer With Us</Link>
                            {/* The donor questionnaire is reached from the emailed
                                link only — deliberately not listed here. The page
                                itself is still live at /support/questionnaire. */}
                            {/* One entry, as in the header: the donate page
                                carries the optional event picker, so a gift to
                                an edition starts here too. */}
                            <Link href="/donate">Donate</Link>
                        </div>
                    </div>

                    <div className="ul-footer-widget ul-nwsltr-widget">
                        <h3 className="ul-footer-widget-title">Contact Us</h3>
                        <div className="ul-footer-widget-links ul-footer-contact-links">
                            <a href="mailto:info@kojegroup.com"><i className="flaticon-mail"></i> info@kojegroup.com</a>
                            <a href="tel:234-814-879-4467"><i className="flaticon-telephone-call"></i> 234-814-879-4467 </a>
                        </div>
                        <NewsletterForm />
                    </div>
                </div>
            </div>
        </div>

        {/* <!-- footer bottom --> */}
        <div className="ul-footer-bottom">
            <div className="ul-footer-container">
                <div className="ul-footer-bottom-wrapper">
                    <p className="copyright-txt">&copy;
                        <span id="footer-copyright-year"></span> KOJE GROUP. All rights reserved
                    </p>
                    {/* <div className="ul-footer-bottom-nav"><Link href="https://www.harlerosystems.com"> ⓓ Designed and Developed by Harlero Systems</Link> </div> */}
                </div>
            </div>
        </div>

        {/* <!-- vector --> */}
        <div className="ul-footer-vectors">
            <img src="/assets/img/footer-vector-img.png" alt="Footer Image" className="ul-footer-vector-1" />
        </div>
    </footer>    
    </>
  )
}

export default Footer