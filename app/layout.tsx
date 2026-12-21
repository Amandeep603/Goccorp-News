import type { Metadata } from "next";
import { Inter, Playfair_Display } from "next/font/google";
import "./globals.css";
import Header from "@/components/public/Header";
import Footer from "@/components/public/Footer";
import GoogleTranslate from "@/components/public/GoogleTranslate";
import GoogleAnalyticsConsent from "@/components/analytics/GoogleAnalyticsConsent";
import CloudflareWebAnalytics from "@/components/analytics/CloudflareWebAnalytics";
import AdSenseScript from "@/components/ads/AdSenseScript";
import { getPublicAdSenseConfig, shouldExposeAdSenseVerificationMeta } from "@/lib/adsense";
import {
  getBaseUrl,
  SITE_NAME,
  DEFAULT_SITE_TITLE,
  DEFAULT_SITE_DESCRIPTION,
  DEFAULT_OG_IMAGE,
  DEFAULT_OG_IMAGE_WIDTH,
  DEFAULT_OG_IMAGE_HEIGHT,
} from "@/lib/seo";
import { getNavbarCategories } from "@/lib/categories";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const playfair = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(getBaseUrl()),
  title: {
    default: DEFAULT_SITE_TITLE,
    template: `%s | ${SITE_NAME}`,
  },
  description: DEFAULT_SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  authors: [{ name: SITE_NAME }],
  creator: SITE_NAME,
  publisher: SITE_NAME,
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  alternates: {
    types: {
      "application/rss+xml": [
        { url: "/rss.xml", title: "GovCorp News RSS Feed" },
      ],
    },
  },
  ...(process.env.GOOGLE_SITE_VERIFICATION?.trim()
    ? {
        verification: {
          google: process.env.GOOGLE_SITE_VERIFICATION.trim(),
        },
      }
    : {}),
  ...(shouldExposeAdSenseVerificationMeta(process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID)
    ? {
        other: {
          "google-adsense-account": process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID!.trim(),
        },
      }
    : {}),
  openGraph: {
    title: DEFAULT_SITE_TITLE,
    description: DEFAULT_SITE_DESCRIPTION,
    siteName: SITE_NAME,
    images: [
      {
        url: DEFAULT_OG_IMAGE,
        width: DEFAULT_OG_IMAGE_WIDTH,
        height: DEFAULT_OG_IMAGE_HEIGHT,
        alt: SITE_NAME,
      },
    ],
    locale: "en_IN",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: DEFAULT_SITE_TITLE,
    description: DEFAULT_SITE_DESCRIPTION,
    images: [DEFAULT_OG_IMAGE],
  },
  icons: {
    icon: [
      { url: "/favicon.ico" },
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
    ],
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
};

export const revalidate = 3600;

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const initialNavItems = await getNavbarCategories();
  const gaMeasurementId = (process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || "").trim();
  const cfAnalyticsToken = (process.env.NEXT_PUBLIC_CLOUDFLARE_ANALYTICS_TOKEN || "").trim();
  const adConfig = getPublicAdSenseConfig();

  return (
    <html lang="en" className={`${inter.variable} ${playfair.variable}`} suppressHydrationWarning>
      <body className="font-sans antialiased bg-background min-h-screen flex flex-col" suppressHydrationWarning>
        <Header initialNavItems={initialNavItems} />
        <div className="flex-1">{children}</div>
        <Footer />
        <GoogleAnalyticsConsent
          measurementId={gaMeasurementId}
          googleCmpEnabled={adConfig.cmpEnabled}
        />
        <AdSenseScript
          clientId={adConfig.clientId}
          adsEnabled={adConfig.adsEnabled}
          verificationScriptEnabled={adConfig.verificationScriptEnabled}
        />
        <CloudflareWebAnalytics token={cfAnalyticsToken} />
        <GoogleTranslate />
      </body>
    </html>
  );
}
