import type { Metadata } from "next";
import { Instrument_Serif, Inter } from "next/font/google";
import "./globals.css";
import { CartProvider } from "@/lib/cart";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { CartDrawer } from "@/components/cart-drawer";

const serif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  variable: "--font-serif",
  display: "swap",
});

const sans = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Rime — Winter clothing, built for the cold",
    template: "%s — Rime",
  },
  description:
    "Rime makes considered winter clothing for men: down parkas, wool overcoats, merino knitwear and accessories. Designed in Oslo, made in small runs.",
  openGraph: {
    title: "Rime — Winter clothing, built for the cold",
    description:
      "Down parkas, wool overcoats and merino knitwear. Designed in Oslo, made in small runs.",
    url: siteUrl,
    siteName: "Rime",
    images: [{ url: "/images/hero-winter.jpg", width: 2400, height: 1600 }],
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Rime — Winter clothing, built for the cold",
    description: "Down parkas, wool overcoats and merino knitwear. Designed in Oslo.",
    images: ["/images/hero-winter.jpg"],
  },
  icons: { icon: "/icon.svg" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
        lang="en"
        className={`${serif.variable} ${sans.variable}`}
        data-scroll-behavior="smooth"
      >
      <body>
        <CartProvider>
          <a href="#main" className="skip-link">
            Skip to content
          </a>
          <SiteHeader />
          <main id="main">{children}</main>
          <SiteFooter />
          <CartDrawer />
        </CartProvider>
      </body>
    </html>
  );
}
