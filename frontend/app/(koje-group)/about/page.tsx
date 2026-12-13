import { AboutTexts } from "@/components/guest/aboutTexts"
import { MissionVision } from "@/components/guest/missionVision"
import BreadCrumbs from "@/components/guest/breadCrumbs"
import Partners from "@/components/guest/partners";
import { PartnersData } from "@/data/partners";


const Home = () => {
  return (
    <main>               
        {/* breadcrum starts */}
        <BreadCrumbs title="About Us" />
        {/* breadcrum ends  */}

        {/*       {/* about us starts  */}              
        <AboutTexts
          showButton={false}
          paragraphs={[
            "Koje Group works across fashion, apparel manufacturing, retail and enterprise development. Through our arms we make products, deliver services and open doors for individuals, brands and communities to grow.",
            "From bespoke fashion and uniform production to creative enterprise programmes, we build lasting solutions that bring together creativity, professionalism and real impact, helping brands grow and entrepreneurs thrive.",
          ]}
        />
        {/* about u sends  */}

        {/* mission and visison section */}
        <MissionVision />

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