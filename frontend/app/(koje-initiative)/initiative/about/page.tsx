import { AboutTexts } from "@/components/guest/aboutTexts";
import { MissionVision } from "@/components/guest/missionVision";
import BreadCrumbs from "@/components/guest/breadCrumbs";
import Partners from "@/components/guest/partners";
import { PartnersData } from "@/data/partners";

export const metadata = {
  title: "About | Koje Initiative",
  description:
    "Koje Initiative connects creatives, entrepreneurs and creative businesses to the people, markets, knowledge and opportunities that move their ideas forward.",
};

/* Same layout as the Koje Group about page — only the copy differs. */
export default function InitiativeAboutPage() {
  return (
    <main>
      <BreadCrumbs title="About Us" />

      <AboutTexts
        subTitle="About Koje Initiative"
        title="Creating Platforms for African Creativity."
        paragraphs={[
          "Koje Initiative is the enterprise-development arm of Koje Group. Through The POPUP Market, The Creative Founder's Circle, The Creative Business Summit and The Creative Festival, we give creative businesses spaces to show their work, learn, meet customers and grow.",
          "We work alongside partners who believe in the creative economy, so that talented founders get the visibility, knowledge and networks to build businesses that last.",
        ]}
        image="/images/BTA_3491.jpg"
        image2="/images/six.jpg"
        titleAccent="African Creativity."
        imageAlt="Koje Initiative"
        stat={{ number: "05+", text: "Editions of The POPUP Market" }}
        showButton={false}
      />

      <MissionVision
        mission="To connect African creatives and creative businesses with the markets, knowledge, networks and opportunities they need to grow."
        missionPoints={[
          "Curated marketplaces that put creative brands in front of the right customers.",
          "Practical learning on pricing, production, funding and growth.",
          "Communities where founders and creatives support one another.",
          "Partnerships that bring new resources into the creative economy.",
        ]}
        vision="A thriving African creative economy where every talented creative has the platform and support to build a lasting business."
      />

      <Partners partners={PartnersData} subtitle="Our Partners" title="Proudly Partnered With" />
    </main>
  );
}
