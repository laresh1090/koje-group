import type { Metadata } from "next";

import { Manrope, Quicksand, Caveat } from "next/font/google";

// import "@/public/assets/vendor/bootstrap/bootstrap.min.css";
// import "@/public/assets/vendor/splide/splide.min.css";
// import "@/public/assets/vendor/swiper/swiper-bundle.min.css";
// import "@/public/assets/vendor/slim-select/slimselect.css";
// import "@/public/assets/vendor/animate-wow/animate.min.css";
// import "@/public/assets/vendor/flatpickr/flatpickr.min.css";
import "@/public/assets/icon/flaticon_charitics.css";

import "bootstrap/dist/css/bootstrap.min.css";

import "bootstrap-icons/font/bootstrap-icons.css";

import "./globals.css";
import Preloader from "@/components/layout/preloader";
import BootstrapProvider from "@/components/providers/bootstrapProvider";
import ScrollToTop from "@/components/layout/scrollToTop";
import { AuthProvider } from "@/components/providers/authProvider";





/* `variable` declares the CSS custom property on <html> with the hashed family
   name Next generates. globals.css must reference these via var() — never
   redeclare them as literal "Manrope"/"Quicksand", which resolves to nothing. */
const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
  display: "swap",
  fallback: ["system-ui", "Segoe UI", "Arial", "sans-serif"],
});

const quicksand = Quicksand({
  subsets: ["latin"],
  variable: "--font-quicksand",
  display: "swap",
  fallback: ["system-ui", "Segoe UI", "Arial", "sans-serif"],
});

const caveat = Caveat({
  subsets: ["latin"],
  variable: "--font-caveat",
  display: "swap",
  fallback: ["cursive"],
});

export const metadata: Metadata = {
  title: "Koje Group | Official website",
  description: "From fashion and manufacturing to creative enterprise development, we create platforms, products, and experiences that help individuals and organizations grow.",
  icons: {
    icon: "/images/fav4.png",
  },
};


export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${manrope.variable} ${quicksand.variable} ${caveat.variable}`}      
    >
      <body>
        {/* Only what every page needs, whoever is looking at it. The public
            header, footer, sidebar and search live in app/(guest)/layout.tsx:
            rendering them here put the marketing chrome around the admin and
            vendor dashboards too. */}
        <AuthProvider>
          <BootstrapProvider />
          <Preloader />
          {children}
          <ScrollToTop />
        </AuthProvider>
      </body>

    </html>
  );
}