import VendorShell from "@/components/guest/vendorShell";

export const metadata = {
  title: "Vendor Dashboard | Koje Group",
};

/**
 * The dashboard shell for everything under /vendor.
 *
 * Before this existed, vendor pages rendered inside the marketing site — a
 * breadcrumb banner, a full site footer, newsletter sign-up and all. That is
 * the right frame for a page you are trying to convince someone with, and the
 * wrong one for a page they log into to get work done.
 *
 * The shell is a client component because the sidebar reads auth state, which
 * lives in localStorage. The layout itself stays a server component so the
 * metadata above is still static.
 */
export default function VendorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <VendorShell>{children}</VendorShell>;
}
