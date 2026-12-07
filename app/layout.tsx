import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, DM_Sans } from "next/font/google";
import Script from "next/script";
import { Analytics } from "@vercel/analytics/next";
import { AttributionProvider } from "@/components/AttributionProvider";
import { DESCRIPTION } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";
import "./globals.css";

// Self-hosted via next/font (replaces the source's render-blocking Google
// Fonts <link> tags) — no external request, directly helps first paint on
// cellular.
const cormorantGaramond = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["500", "600"],
  style: ["normal", "italic"],
  variable: "--font-cormorant",
  display: "swap",
});

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-dm-sans",
  display: "swap",
});

const TITLE = "Nola Home — The room you have, and the one you keep saving.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: TITLE,
  description: DESCRIPTION,
  alternates: {
    canonical: "/",
  },
  // Safari's native "Open / Get" Smart App Banner, on every page.
  other: { "apple-itunes-app": "app-id=6812385415" },
  openGraph: {
    type: "website",
    url: SITE_URL,
    siteName: "Nola Home",
    title: TITLE,
    description: DESCRIPTION,
    images: [
      {
        url: "/og.jpg",
        width: 1200,
        height: 630,
        alt: "Nola Home: a redesigned room, before and after",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    images: ["/og.jpg"],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${cormorantGaramond.variable} ${dmSans.variable}`}>
      <body>
        <AttributionProvider>{children}</AttributionProvider>
        <Analytics />
        <Script
          defer
          src="https://cloud.umami.is/script.js"
          data-website-id="3983af40-7d5a-4636-b225-f8ac2bf84070"
          strategy="afterInteractive"
        />
      </body>
    </html>
  );
}
