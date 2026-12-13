import CarouselSlider from "@/components/guest/carouselslider";
import { Card1 } from "@/components/guest/card1";
import { Cta1 } from "@/components/guest/cta1";
import { AboutTexts } from "@/components/guest/aboutTexts";
import Galleri from "@/components/guest/galleri";
import HomeEvents from "@/components/guest/homeEvents";
import Partners from "@/components/guest/partners";
import { PartnersData } from "@/data/partners";
import { PRODUCTION_HREF, UNIFORMS_HREF } from "@/data/originals";

/* Logo files live in /public/images/partners/ — see the README there to swap
   one. Each opens the partner's own site in a new tab. */


const galleryItems = [
      {
          image: "/images/77.jpg",
          title: "Art Exhibition",
          class: "col-lg-8 col-md-6 col-10 col-xxs-12",
      },
      {
          image: "/images/004.jpg",
          title: "Hand Crafted Souvenir",
          class: "col-lg-4 col-md-6 col-10 col-xxs-12",
      },
      {
          image: "/images/003.jpg",
          title: "Art Exhibition",
          class: "col-lg-4 col-md-6 col-10 col-xxs-12",
      },
      {
          image: "/images/002.jpg",
          title: "Link Up & Networking",
          class: "col-lg-8 col-md-6 col-10 col-xxs-12",
      },
    ];  

const ctaItems = [
  {
    title: "Dress With Confidence. Stand Out With Purpose.",
    description: [
      "At Koje Originals, we create bespoke Afrocentric fashion for individuals who appreciate quality craftsmanship, cultural expression, and timeless style, Every outfit is carefully tailored to reflect your personality, fit perfectly, and leave a lasting impression."],
    link: "/koje-originals",
    left: true
  },
  {
    title: "Need Uniforms or Bulk Outfits Production?",
    description: [
      "We help schools, hotels, corporate organizations, and fashion brands bring their apparel ideas to life through professional manufacturing solutions.",      
      "From concept and sampling to production and delivery, we provide high-quality uniforms and apparel designed for comfort, durability, and brand consistency. "],  
    link: UNIFORMS_HREF,
    btnText: "Get a Quote",
    left: false
  }
];

const items = [
  { 
    label: "Koje Originals", 
    description: "Bespoke Afrocentric fashion crafted for individuals who value style, culture, and quality.",
    link: "/koje-originals" ,
    image : "",
    icon: 
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="6" cy="6" r="3" /><path d="M8.12 8.12 12 12" /><path d="M20 4 8.12 15.88" /><circle cx="6" cy="18" r="3" /><path d="M14.8 14.8 20 20" />
          </svg>
    
  },
  { 
    label: "Koje Essentials", 
    description: "Contemporary ready-to-wear fashion designed for everyday confidence.",
    link: "/koje-essentials" ,
    image : "",
    icon : 
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z" />
          </svg>
  },
  { 
    label: "Koje Initiative", 
    description: "Empowering creatives, entrepreneurs, and small businesses through opportunities, collaboration, and growth-focused programs.",
    link: "/initiative" ,
    image : "",
    icon :
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M7 20h10" /><path d="M10 20c5.5-2.5.8-6.4 3-10" /><path d="M9.5 9.4c1.1.8 1.8 2.2 2.3 3.7-2 .4-3.5.4-4.8-.3-1.2-.6-2.3-1.9-3-4.2 2.8-.5 4.4 0 5.5.8z" /><path d="M14.1 6a7 7 0 0 0-1.1 4c1.9-.1 3.3-.6 4.3-1.4 1-1 1.6-2.3 1.7-4.6-2.7.1-4 1-4.9 2z" />
          </svg>
  },
  { 
    label: "Koje Production", 
    description: "Professional uniform and apparel manufacturing for businesses, schools, hotels, and institutions.",
    link: PRODUCTION_HREF,
    image : "",
    icon :
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M2 20a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8l-7 5V8l-7 5V4a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z" /><path d="M17 18h1" /><path d="M12 18h1" /><path d="M7 18h1" />
          </svg>
  },
];


const aboutFeatures = [
  { title: "Fashion & Craft", text: "Bespoke Originals and ready-to-wear Essentials.", icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><circle cx="6" cy="6" r="3" /><path d="M8.12 8.12 12 12" /><path d="M20 4 8.12 15.88" /><circle cx="6" cy="18" r="3" /><path d="M14.8 14.8 20 20" /></svg> },
  { title: "Production", text: "Uniforms and bulk outfits for organisations.", icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M2 20a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8l-7 5V8l-7 5V4a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z" /><path d="M17 18h1" /><path d="M12 18h1" /><path d="M7 18h1" /></svg> },
  { title: "Creative Enterprise", text: "Markets, summits and programmes for creatives.", icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M7 20h10" /><path d="M10 20c5.5-2.5.8-6.4 3-10" /><path d="M9.5 9.4c1.1.8 1.8 2.2 2.3 3.7-2 .4-3.5.4-4.8-.3-1.2-.6-2.3-1.9-3-4.2 2.8-.5 4.4 0 5.5.8z" /><path d="M14.1 6a7 7 0 0 0-1.1 4c1.9-.1 3.3-.6 4.3-1.4 1-1 1.6-2.3 1.7-4.6-2.7.1-4 1-4.9 2z" /></svg> },
  { title: "Community", text: "Partners and volunteers growing together.", icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></svg> },
];

const carouselItems = {
  images : [
    "/images/one.jpg",
    "/images/two.jpg",
    "/images/six.jpg",
    "/images/four.jpg",
    "/images/77.jpg",
  ],
  content1 : "Building Today. Inspiring Tomorrow.",
  content2 : "Shaping Ideas Into Opportunities",
  content3 : "From fashion and manufacturing to creative enterprise development, we create platforms, products, and experiences that help individuals and organizations grow.",
  btnText : "Discover What We Do"
}


const Home = () => {
  return (
    <main>
       {/*carousel slider section starts  */}
      <CarouselSlider items={carouselItems} />
      {/* carousel slider sections ends */}

      {/* koje arms section starts */}
      <section className="ul-features ul-section-spacing" id="arms">
          <div className="ul-container">
              <div className="ul-section-heading text-center justify-content-center">
                  <div>
                      <span className="ul-section-sub-title">Koje Group</span>
                      <h2 className="ul-section-title">The Koje Arms</h2>
                  </div>
              </div>                  
                    <Card1  items={items} initiative={false} />                              
          </div>
          
      </section>        
      {/* koje arms section ends */}

      {/* koje originals & koje production sales funnel entry cta starts */}
      <section className="ul-volunteer">
        <Cta1 items={ctaItems} />      
      </section>
      {/* koje originals & koje production sales funnel entry cta  ends */}

      {/* about us starts  */}              
      <AboutTexts features={aboutFeatures} />      
      {/* about u sends  */}

      {/* Events Section starts here  */}
      <HomeEvents />
      {/* Events section ends here  */}

      {/* gallery section starts here  */}
      <section className="ul-projects ul-section-spacing">

        <div className="ul-container">

            <div className="ul-section-heading text-center justify-content-center">
                <div>
                    <span className="ul-section-sub-title">
                        Koje Initiative
                    </span>

                    <h2 className="ul-section-title">
                        Featured Moments From Koje Initiative Events
                    </h2>
                </div>
            </div>

            <Galleri items={galleryItems} />

        </div>

      </section>
      {/* gallery section ends here  */}

      {/* partners section starts here  */}
      <Partners
        partners={PartnersData}
        subtitle="Our Partners"
        title="Proudly Partnered With"
      />
      {/* partners section ends here  */}

    </main>
  )
}

export default Home