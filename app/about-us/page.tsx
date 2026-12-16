import type { Metadata } from "next";
import Link from "next/link";
import {
  Building2,
  Landmark,
  Construction,
  Zap,
  Shield,
  Banknote,
  Factory,
  ArrowRight,
  Compass,
} from "lucide-react";
import PageBreadcrumbs from "@/components/public/PageBreadcrumbs";
import {
  SITE_NAME,
  DEFAULT_OG_IMAGE,
  getAboutPageStructuredData,
  serializeJsonLd,
} from "@/lib/seo";

const PAGE_TITLE = "About Us";
const PAGE_DESCRIPTION =
  "Learn about GovCorp News, a digital news platform covering India's PSUs, government institutions, corporate sector and industrial developments.";

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  alternates: {
    canonical: "/about-us",
  },
  openGraph: {
    title: `${PAGE_TITLE} | ${SITE_NAME}`,
    description: PAGE_DESCRIPTION,
    url: "/about-us",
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

const COVERAGE_AREAS = [
  {
    title: "Public Sector Undertakings (PSUs)",
    detail:
      "News, leadership appointments, operational developments, and announcements across India's Public Sector Undertakings.",
    href: "/companies/psus",
    icon: Building2,
  },
  {
    title: "Central Public Sector Enterprises (CPSEs)",
    detail:
      "Coverage of Central Public Sector Enterprises, institutional initiatives, and strategic enterprise updates.",
    href: "/companies",
    icon: Landmark,
  },
  {
    title: "Government Policies & Institutions",
    detail:
      "Reporting on policy decisions, regulatory updates, and developments across India's government departments and institutions.",
    href: "/government",
    icon: Compass,
  },
  {
    title: "Infrastructure",
    detail:
      "Coverage of major project announcements, public works, transport, and national infrastructure initiatives.",
    href: "/sectors/infrastructure",
    icon: Construction,
  },
  {
    title: "Energy",
    detail:
      "Updates across power, oil and natural gas, and India's evolving energy landscape.",
    href: "/sectors/power",
    icon: Zap,
  },
  {
    title: "Defence",
    detail:
      "Developments across defence production, institutional milestones, and strategic public sector initiatives.",
    href: "/sectors/defence",
    icon: Shield,
  },
  {
    title: "Finance",
    detail:
      "Reporting on public finance, banking, financial institutions, and market-linked developments.",
    href: "/market",
    icon: Banknote,
  },
  {
    title: "Corporate & Industry Ecosystem",
    detail:
      "Business developments, corporate news, and key updates across India's industrial and wider business ecosystem.",
    href: "/sectors",
    icon: Factory,
  },
];

export default function AboutUsPage() {
  const jsonLd = getAboutPageStructuredData();

  return (
    <div className="w-full bg-background min-h-screen pb-16 font-sans">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />

      <PageBreadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "About Us" },
        ]}
      />

      {/* Editorial Hero Masthead */}
      <header className="bg-navy text-white border-b-4 border-saffron">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-9 sm:py-12">
          <div className="max-w-3xl">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-saffron mb-2.5">
              India&apos;s PSU &amp; Corporate News Network
            </p>
            <h1 className="font-playfair text-3xl sm:text-4xl lg:text-[44px] font-extrabold tracking-tight leading-[1.15]">
              About Us
            </h1>
            <p className="mt-3.5 text-base sm:text-lg text-slate-200 leading-relaxed">
              GovCorp News is an independent digital news platform covering developments across India&apos;s public sector, government institutions and corporate landscape.
            </p>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8 space-y-10">
        {/* Two-Column Editorial Overview & Mission */}
        <section aria-labelledby="overview-heading" className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <article className="lg:col-span-8 bg-white border border-gray-200 border-t-2 border-t-navy rounded-xs p-6 sm:p-8">
            <div className="flex items-center gap-2.5 pb-3 mb-5 border-b border-gray-200">
              <span className="w-2 h-5 bg-saffron rounded-xs" aria-hidden="true" />
              <h2
                id="overview-heading"
                className="font-playfair text-2xl font-bold text-navy tracking-tight"
              >
                Platform Overview
              </h2>
            </div>

            <div className="space-y-4 text-gray-700 text-[15px] sm:text-base leading-[1.75]">
              <p>
                We bring readers news and updates on Public Sector Undertakings (PSUs), Central Public Sector Enterprises (CPSEs), government policies, infrastructure, energy, defence, finance, industry and the wider business ecosystem.
              </p>
              <p>
                From major project announcements and infrastructure initiatives to leadership appointments, policy decisions, business developments and institutional achievements, we focus on stories that matter to professionals, industry stakeholders, policymakers and readers interested in India&apos;s economic and industrial growth.
              </p>
            </div>
          </article>

          {/* Editorial Mission */}
          <aside
            aria-labelledby="mission-heading"
            className="lg:col-span-4 bg-white border border-gray-200 border-t-2 border-t-saffron rounded-xs p-6 sm:p-7"
          >
            <p className="text-[11px] font-bold uppercase tracking-wider text-saffron mb-1.5">
              Editorial Mission
            </p>
            <h2
              id="mission-heading"
              className="font-playfair text-xl font-bold text-navy tracking-tight pb-3 mb-4 border-b border-gray-200"
            >
              Stories That Matter
            </h2>
            <p className="text-sm text-gray-700 leading-relaxed">
              We aim to make important developments in India&apos;s government and corporate sectors accessible through timely, clear and informative news coverage.
            </p>
            <ul className="mt-4 pt-4 border-t border-gray-100 space-y-2 text-xs sm:text-sm text-gray-700">
              <li className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-saffron mt-2 shrink-0" />
                <span>Major project announcements &amp; infrastructure initiatives</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-saffron mt-2 shrink-0" />
                <span>Leadership appointments &amp; policy decisions</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-saffron mt-2 shrink-0" />
                <span>Business developments &amp; institutional achievements</span>
              </li>
            </ul>
          </aside>
        </section>

        {/* Structured Coverage Areas */}
        <section aria-labelledby="coverage-areas-heading">
          <div className="flex items-center justify-between pb-2.5 mb-5 border-b-2 border-navy">
            <div className="flex items-center gap-2.5">
              <span className="w-2 h-5 bg-saffron rounded-xs" aria-hidden="true" />
              <h2
                id="coverage-areas-heading"
                className="font-playfair text-2xl font-bold text-navy tracking-tight"
              >
                Coverage Areas
              </h2>
            </div>
            <span className="hidden sm:inline text-xs font-semibold uppercase tracking-wider text-gray-500">
              Public Sector, Policy &amp; Industry
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border-t border-l border-gray-200 bg-white">
            {COVERAGE_AREAS.map((area) => {
              const Icon = area.icon;
              return (
                <Link
                  key={area.title}
                  href={area.href}
                  className="group p-5 border-r border-b border-gray-200 hover:bg-slate-50/80 transition-colors flex flex-col justify-between focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-saffron"
                >
                  <div>
                    <div className="flex items-center gap-2.5 mb-3">
                      <span className="w-8 h-8 rounded-xs bg-navy/5 border border-navy/15 flex items-center justify-center text-navy shrink-0 group-hover:bg-navy group-hover:text-white transition-colors">
                        <Icon className="w-4 h-4" aria-hidden="true" />
                      </span>
                      <h3 className="font-playfair text-base font-bold text-navy group-hover:text-saffron transition-colors leading-snug">
                        {area.title}
                      </h3>
                    </div>
                    <p className="text-xs sm:text-[13px] text-gray-600 leading-relaxed">
                      {area.detail}
                    </p>
                  </div>
                  <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-navy group-hover:text-saffron transition-colors">
                    <span>View coverage</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Editorial Transparency & Governance Standards */}
        <section
          aria-labelledby="standards-heading"
          className="bg-white border border-gray-200 border-t-2 border-t-saffron rounded-xs p-6 sm:p-8"
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 mb-4 border-b border-gray-200">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-saffron mb-1">
                Publisher Transparency
              </p>
              <h2 id="standards-heading" className="font-playfair text-xl sm:text-2xl font-bold text-navy">
                Independent Status &amp; Editorial Standards
              </h2>
            </div>
            <Link
              href="/authors"
              className="text-xs font-bold uppercase tracking-wider text-navy hover:text-saffron transition-colors shrink-0"
            >
              Meet Contributors &amp; Editorial Desk →
            </Link>
          </div>
          <p className="text-sm text-gray-700 leading-relaxed max-w-4xl">
            GovCorp News operates as an independent digital news publication and is not an official publication or representative of any government ministry, PSU, CPSE, or corporate organisation unless expressly stated. Review our public governance commitments below:
          </p>
          <div className="mt-4 flex flex-wrap gap-2.5">
            <Link
              href="/editorial-policy"
              className="px-3.5 py-2 text-xs font-semibold rounded-xs border border-gray-200 bg-slate-50 text-navy hover:border-navy transition-colors"
            >
              Editorial Policy
            </Link>
            <Link
              href="/corrections-policy"
              className="px-3.5 py-2 text-xs font-semibold rounded-xs border border-gray-200 bg-slate-50 text-navy hover:border-navy transition-colors"
            >
              Corrections Policy
            </Link>
            <Link
              href="/disclaimer"
              className="px-3.5 py-2 text-xs font-semibold rounded-xs border border-gray-200 bg-slate-50 text-navy hover:border-navy transition-colors"
            >
              Disclaimer
            </Link>
            <Link
              href="/advertising-disclosure"
              className="px-3.5 py-2 text-xs font-semibold rounded-xs border border-gray-200 bg-slate-50 text-navy hover:border-navy transition-colors"
            >
              Advertising &amp; Sponsorship Disclosure
            </Link>
          </div>
        </section>

        {/* Contact Us Call-to-Action */}
        <section className="bg-white border border-gray-200 border-t-2 border-t-navy rounded-xs p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-wider text-saffron mb-1">
              News Desk &amp; Corporate Communications
            </p>
            <h2 className="font-playfair text-xl sm:text-2xl font-bold text-navy">
              Have a News Update or Official Announcement?
            </h2>
            <p className="mt-1.5 text-sm text-gray-600 leading-relaxed">
              Connect with the GovCorp News editorial desk for press releases, media communications, partnerships, or reader enquiries.
            </p>
          </div>
          <Link
            href="/contact-us"
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xs bg-navy text-white text-sm font-bold hover:bg-navy/90 transition-colors shrink-0 w-fit focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron focus-visible:ring-offset-2"
          >
            <span>Contact Us</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </section>
      </main>
    </div>
  );
}
