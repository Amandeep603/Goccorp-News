import type { Metadata } from "next";
import Link from "next/link";
import {
  Mail,
  Newspaper,
  Building2,
  Megaphone,
  MessageSquare,
  Globe,
  ExternalLink,
} from "lucide-react";
import PageBreadcrumbs from "@/components/public/PageBreadcrumbs";
import ContactForm from "@/components/public/ContactForm";
import {
  SITE_NAME,
  DEFAULT_OG_IMAGE,
  OFFICIAL_EMAIL,
  OFFICIAL_LINKEDIN_URL,
  CANONICAL_PRODUCTION_URL,
  getContactPageStructuredData,
  serializeJsonLd,
} from "@/lib/seo";

const PAGE_TITLE = "Contact Us";
const PAGE_DESCRIPTION =
  "Contact GovCorp News for press releases, editorial submissions, corporate communications, advertising, partnerships and reader feedback.";

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  alternates: {
    canonical: "/contact-us",
  },
  openGraph: {
    title: `${PAGE_TITLE} | ${SITE_NAME}`,
    description: PAGE_DESCRIPTION,
    url: "/contact-us",
    siteName: SITE_NAME,
    images: [
      {
        url: DEFAULT_OG_IMAGE,
        width: 1200,
        height: 630,
        alt: `${PAGE_TITLE} | ${SITE_NAME}`,
      },
    ],
    locale: "en_IN",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: `${PAGE_TITLE} | ${SITE_NAME}`,
    description: PAGE_DESCRIPTION,
    images: [DEFAULT_OG_IMAGE],
  },
};

export default function ContactUsPage() {
  const jsonLd = getContactPageStructuredData();

  return (
    <div className="w-full bg-background min-h-screen pb-16 font-sans">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />

      <PageBreadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "Contact Us" },
        ]}
      />

      {/* Editorial Page Header */}
      <header className="bg-navy text-white border-b-4 border-saffron">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-9 sm:py-12">
          <div className="max-w-3xl">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-saffron mb-2.5">
              News Desk &amp; Communications
            </p>
            <h1 className="font-playfair text-3xl sm:text-4xl lg:text-[42px] font-extrabold tracking-tight leading-tight">
              Contact Us
            </h1>
            <p className="mt-3 text-base sm:text-lg text-slate-200 leading-relaxed">
              Get in touch with GovCorp News for press releases, editorial submissions, corporate communications, advertising, partnerships and reader feedback.
            </p>
          </div>
        </div>
      </header>

      {/* Main Two-Column Editorial Contact Layout */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Approved Editorial & Corporate Contact Directory */}
          <div className="lg:col-span-5 bg-white border border-gray-200 border-t-4 border-t-saffron rounded-xs divide-y divide-gray-200">
            {/* Get in Touch with GovCorp News */}
            <section className="p-6">
              <h2 className="font-playfair text-xl font-bold text-navy tracking-tight mb-2.5">
                Get in Touch with GovCorp News
              </h2>
              <div className="space-y-2.5 text-sm text-gray-700 leading-relaxed">
                <p>
                  We value communication with our readers, industry professionals, public relations teams, government organisations and corporate representatives.
                </p>
                <p>
                  Whether you want to share a news update, submit a press release, provide feedback or explore media and advertising opportunities, we would be happy to hear from you.
                </p>
              </div>
            </section>

            {/* Editorial and News Submissions */}
            <section className="p-6">
              <div className="flex items-center gap-2.5 mb-2.5">
                <Newspaper className="w-4 h-4 text-saffron shrink-0" aria-hidden="true" />
                <h2 className="font-playfair text-lg font-bold text-navy">
                  Editorial and News Submissions
                </h2>
              </div>
              <div className="space-y-2.5 text-sm text-gray-700 leading-relaxed">
                <p>
                  Have a news update, press release, official announcement or story idea to share?
                </p>
                <p>
                  We welcome submissions from Public Sector Undertakings (PSUs), government departments, corporate organisations, public relations professionals, Corporate Communications teams and industry representatives.
                </p>
                <p className="text-xs sm:text-sm font-medium text-navy">
                  Email:{" "}
                  <a
                    href={`mailto:${OFFICIAL_EMAIL}`}
                    className="underline decoration-saffron/60 underline-offset-2 hover:text-saffron transition-colors"
                  >
                    {OFFICIAL_EMAIL}
                  </a>
                </p>
                <p className="text-xs text-gray-600">
                  Submissions are reviewed by our editorial team for consideration and publication. Publication is subject to editorial discretion.
                </p>
              </div>
            </section>

            {/* Media and Corporate Communications */}
            <section className="p-6">
              <div className="flex items-center gap-2.5 mb-2.5">
                <Building2 className="w-4 h-4 text-saffron shrink-0" aria-hidden="true" />
                <h2 className="font-playfair text-lg font-bold text-navy">
                  Media and Corporate Communications
                </h2>
              </div>
              <p className="text-sm text-gray-700 leading-relaxed">
                Corporate Communications teams, Public Relations Officers (PROs), media consultants and official spokespersons are welcome to connect with us for sharing organisational developments, project updates, appointments, achievements and media statements.
              </p>
            </section>

            {/* Advertising and Partnerships */}
            <section className="p-6">
              <div className="flex items-center gap-2.5 mb-2.5">
                <Megaphone className="w-4 h-4 text-saffron shrink-0" aria-hidden="true" />
                <h2 className="font-playfair text-lg font-bold text-navy">
                  Advertising and Partnerships
                </h2>
              </div>
              <div className="space-y-2 text-sm text-gray-700 leading-relaxed">
                <p>
                  Interested in advertising, brand visibility or exploring a partnership with GovCorp News?
                </p>
                <p>Reach out to us to discuss potential opportunities. Commercial and sponsored placements follow our{" "}
                  <Link href="/advertising-disclosure" className="text-navy font-medium underline decoration-saffron/60 underline-offset-2 hover:text-saffron transition-colors">
                    Advertising and Sponsorship Disclosure
                  </Link>
                  .
                </p>
                <p className="text-xs sm:text-sm font-medium text-navy pt-1">
                  Email:{" "}
                  <a
                    href={`mailto:${OFFICIAL_EMAIL}`}
                    className="underline decoration-saffron/60 underline-offset-2 hover:text-saffron transition-colors"
                  >
                    {OFFICIAL_EMAIL}
                  </a>
                </p>
              </div>
            </section>

            {/* Feedback and General Enquiries */}
            <section className="p-6">
              <div className="flex items-center gap-2.5 mb-2.5">
                <MessageSquare className="w-4 h-4 text-saffron shrink-0" aria-hidden="true" />
                <h2 className="font-playfair text-lg font-bold text-navy">
                  Feedback and General Enquiries
                </h2>
              </div>
              <div className="space-y-2 text-sm text-gray-700 leading-relaxed">
                <p>
                  We welcome reader feedback, suggestions, corrections and general enquiries. Your inputs help us improve our coverage and serve our readers better. See our{" "}
                  <Link href="/corrections-policy" className="text-navy font-medium underline decoration-saffron/60 underline-offset-2 hover:text-saffron transition-colors">
                    Corrections Policy
                  </Link>{" "}
                  for factual review requests.
                </p>
                <p className="text-xs sm:text-sm font-medium text-navy pt-1">
                  Email:{" "}
                  <a
                    href={`mailto:${OFFICIAL_EMAIL}`}
                    className="underline decoration-saffron/60 underline-offset-2 hover:text-saffron transition-colors"
                  >
                    {OFFICIAL_EMAIL}
                  </a>
                </p>
              </div>
            </section>
          </div>

          {/* Right Column: Functional Contact Form + Compact Official Contact Panel */}
          <div className="lg:col-span-7 space-y-6">
            <ContactForm />

            {/* Compact Official Contact Panel (Connect With Us) */}
            <section
              aria-labelledby="connect-with-us-heading"
              className="bg-white border border-gray-200 border-t-2 border-t-saffron rounded-xs p-5 sm:p-6"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 mb-4 border-b border-gray-200">
                <div>
                  <h2
                    id="connect-with-us-heading"
                    className="font-playfair text-lg font-bold text-navy"
                  >
                    Connect With Us
                  </h2>
                  <span className="text-xs font-medium text-gray-500">
                    Official GovCorp News Channels
                  </span>
                </div>
                <a
                  href={`mailto:${OFFICIAL_EMAIL}`}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xs bg-navy text-white text-xs sm:text-sm font-semibold hover:bg-navy/90 transition-colors w-fit shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron focus-visible:ring-offset-2"
                >
                  <Mail className="w-4 h-4 text-saffron shrink-0" aria-hidden="true" />
                  <span>Email News Desk Directly</span>
                </a>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
                <div className="p-3 bg-slate-50 border border-gray-200 rounded-xs">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1">
                    Official Email
                  </p>
                  <a
                    href={`mailto:${OFFICIAL_EMAIL}`}
                    className="inline-flex items-center gap-2 font-semibold text-navy hover:text-saffron transition-colors break-all"
                  >
                    <Mail className="w-4 h-4 text-saffron shrink-0" aria-hidden="true" />
                    <span>{OFFICIAL_EMAIL}</span>
                  </a>
                </div>

                <div className="p-3 bg-slate-50 border border-gray-200 rounded-xs">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1">
                    Website
                  </p>
                  <a
                    href={`${CANONICAL_PRODUCTION_URL}/`}
                    className="inline-flex items-center gap-2 font-medium text-navy hover:text-saffron transition-colors break-all"
                  >
                    <Globe className="w-4 h-4 text-saffron shrink-0" aria-hidden="true" />
                    <span>www.govcorpnews.com</span>
                  </a>
                </div>

                <div className="p-3 bg-slate-50 border border-gray-200 rounded-xs">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1">
                    LinkedIn
                  </p>
                  <a
                    href={OFFICIAL_LINKEDIN_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 font-medium text-navy hover:text-saffron transition-colors"
                  >
                    <svg
                      className="w-4 h-4 fill-current text-[#0A66C2] shrink-0"
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                    >
                      <path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z" />
                    </svg>
                    <span>GovCorp News</span>
                    <ExternalLink className="w-3.5 h-3.5 text-gray-400 shrink-0" aria-hidden="true" />
                  </a>
                </div>
              </div>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
