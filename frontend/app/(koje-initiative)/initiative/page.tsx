import CarouselSlider from "@/components/guest/carouselslider";
import { Card1 } from "@/components/guest/card1";
import { Cta1 } from "@/components/guest/cta1";
import { AboutTexts } from "@/components/guest/aboutTexts";
import Galleri from "@/components/guest/galleri";
import HomeEvents from "@/components/guest/homeEvents";
import Partners from "@/components/guest/partners";
import { PartnersData } from "@/data/partners";
import { PROGRAMMES, programmeHref } from "@/data/programmes";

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
    title: "Become A Volunteer.",
    description: [
      "Our events run on people who care about the creative community. As a Koje Initiative volunteer, you help us welcome guests, support vendors and bring every market, summit and gathering to life — while meeting creatives and building real experience."],
    lists: [
      "Event Setup & Logistics",
      "Guest & Vendor Support",
      "Media & Content Creation",
      "Community Outreach"
    ],
    link: "/volunteer",
    image: "/images/british/BTA_4697.jpg",
    btnText: "Become A Volunteer",
    left: true
  },
  {
    title: "Become A Partner.",
    description: [
      "We work with brands and organisations who want to grow the creative economy. Partner with Koje Initiative to reach engaged creative audiences, support emerging businesses and put your brand at the centre of meaningful, well-run events."],
    lists: [
      "Event Sponsorship",
      "Venue & In-kind Support",
      "Brand Visibility",
      "Programme Collaboration"
    ],
    link: "/partner",
    image: "/images/cfc/_47A9819.jpg",
    btnText: "Partner With Us",
    left: false
  }
];

/* One card per programme, each linking to its own page — see data/programmes.ts. */
const items = PROGRAMMES.map((p) => ({
  label: p.title,
  description: p.tagline,
  link: programmeHref(p.slug),
  image: p.image,
  icon: null,
}));

const aboutFeatures = [
  { title: "Markets", text: "Creative brands in front of the right customers.", icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7" /><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" /><path d="M2 7h20" /><path d="M22 7v3a2 2 0 0 1-2 2a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 16 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 12 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 8 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 4 12a2 2 0 0 1-2-2V7" /></svg> },
  { title: "Learning", text: "Practical lessons on pricing, production and growth.", icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" /><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" /></svg> },
  { title: "Community", text: "Founders and creatives supporting one another.", icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></svg> },
  { title: "Partnerships", text: "New resources for the creative economy.", icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="m11 17 2 2a1 1 0 1 0 3-3" /><path d="m14 14 2.5 2.5a1 1 0 1 0 3-3l-3.88-3.88a3 3 0 0 0-4.24 0l-.88.88a1 1 0 1 1-3-3l2.81-2.81a5.79 5.79 0 0 1 7.06-.87l.47.28a2 2 0 0 0 1.42.25L21 4" /><path d="m21 3 1 11h-2" /><path d="M3 3 2 14l6.5 6.5a1 1 0 1 0 3-3" /><path d="M3 4h8" /></svg> },
];

const carouselItems = {
    images : [
      "/images/cfc/_47A9781.jpg",
      "/images/cfc/_47A9819.jpg",
      "/images/popup/edition-3/untitled-3321.webp",
      "/images/popup/edition-2/bta-3476.webp",
      "/images/british/BTA_4831.jpg",
  ],
  content1 : "Where Creativity Meets Opportunity.",
  content2 : "Creating a Platforms for African Creativity",
  content3 : "We connect creatives, entrepreneurs, and creative businesses to the people, markets, knowledge, and opportunities that can move their ideas forward.",
  btnText : "Explore Our Programs"
}


const KojeInitiativePage = () => {
  return (
    <main>     
       {/*carousel slider section starts  */}
      <CarouselSlider items={carouselItems} />              
      {/* carousel slider sections ends */}

      {/* programs and initiatives section starts */}
        <section className="ul-features ul-section-spacing" id="arms">
            <div className="ul-container">
                <div className="ul-section-heading text-center justify-content-center">
                    <div>
                        <span className="ul-section-sub-title">Koje Initiative</span>
                        <h2 className="ul-section-title">Our Programs & Initiatives</h2>
                    </div>
                </div>                  
                      <Card1  items={items} initiative />                              
            </div>            
        </section>        
      {/* koje arms section ends */}

      {/* koje originals & koje production sales funnel entry cta starts */}
        <section className="ul-volunteer">
          <Cta1 items={ctaItems} darkOverlay />      
        </section>
      {/* koje originals & koje production sales funnel entry cta  ends */}

      {/* about us starts  */}              
      <AboutTexts
        subTitle="About Koje Initiative"
        title="Creating Platforms for African Creativity."
        paragraphs={[
          "Koje Initiative connects creatives, entrepreneurs and creative businesses to the markets, knowledge and people that move their ideas forward, through markets, founder gatherings, summits and festivals.",
        ]}
        image="/images/001.jpg"
        image2="/images/six.jpg"
        titleAccent="African Creativity."
        features={aboutFeatures}
        stat={{ number: "05+", text: "Editions of The POPUP Market" }}
      />      
      {/* about u sends  */}

      {/* Events Section starts here  */}
      <HomeEvents />
      {/* Events section ends here  */}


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

export default KojeInitiativePage