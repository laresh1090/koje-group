import type { Metadata } from "next";
import BreadCrumbs from "@/components/guest/breadCrumbs";
import AccountView from "@/components/guest/essentials/accountView";

export const metadata: Metadata = {
  title: "My Account | Koje Essentials",
  description: "Sign in to see your Koje Essentials orders, or track a guest order.",
};

type Props = { searchParams: Promise<{ [key: string]: string | string[] | undefined }> };
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function EssentialsAccountPage({ searchParams }: Props) {
  const q = await searchParams;
  const params = { track: one(q.track), email: one(q.email), linked: one(q.linked), link: one(q.link) };

  return (
    <main>
      <BreadCrumbs title="My Account" />
      <section className="ul-section-spacing">
        <div className="ul-container">
          <AccountView params={params} />
        </div>
      </section>
    </main>
  );
}
