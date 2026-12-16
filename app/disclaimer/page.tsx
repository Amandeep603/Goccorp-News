import type { Metadata } from "next";
import Link from "next/link";
import LegalPageLayout, { type LegalTocItem } from "@/components/public/LegalPageLayout";
import {
  SITE_NAME,
  DEFAULT_OG_IMAGE,
  OFFICIAL_EMAIL,
  CANONICAL_PRODUCTION_URL,
  getLegalPageStructuredData,
} from "@/lib/seo";

const PAGE_TITLE = "Disclaimer";
const PAGE_DESCRIPTION =
  "Read the official editorial, informational, financial, and external-links disclaimer for GovCorp News.";

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  alternates: {
    canonical: "/disclaimer",
  },
  openGraph: {
    title: `${PAGE_TITLE} | ${SITE_NAME}`,
    description: PAGE_DESCRIPTION,
    url: "/disclaimer",
    siteName: SITE_NAME,
    images: [{ url: DEFAULT_OG_IMAGE, width: 1200, height: 630, alt: `${PAGE_TITLE} | ${SITE_NAME}` }],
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

const TOC_ITEMS: LegalTocItem[] = [
  { id: "section-1", title: "1. General Informational Purpose" },
  { id: "section-2", title: "2. Not Financial, Investment, or Legal Advice" },
  { id: "section-3", title: "3. Independent Platform Notice" },
  { id: "section-4", title: "4. Accuracy & Time-Sensitive Developments" },
  { id: "section-5", title: "5. External Links & Third-Party Material" },
  { id: "section-6", title: "6. Contact for Clarifications" },
];

const headingClass =
  "font-playfair text-xl sm:text-2xl font-bold text-navy tracking-tight mb-3 scroll-mt-24 lg:scroll-mt-32";
const linkClass =
  "text-navy font-medium underline decoration-saffron/60 underline-offset-2 hover:text-saffron transition-colors break-words";

export default function DisclaimerPage() {
  const jsonLd = getLegalPageStructuredData({
    path: "/disclaimer",
    name: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    dateModified: "2026-12-16",
  });

  return (
    <LegalPageLayout
      title="Disclaimer"
      lastUpdated="16 December 2026"
      lastUpdatedIso="2026-12-16"
      badgeLabel="Editorial & Legal Notice"
      breadcrumbLabel="Disclaimer"
      tocItems={TOC_ITEMS}
      jsonLd={jsonLd}
      intro={
        <>
          <p>
            This Disclaimer applies to all articles, summaries, translations, images, and materials published on GovCorp News (
            <a href={`${CANONICAL_PRODUCTION_URL}/`} className={linkClass}>
              {CANONICAL_PRODUCTION_URL}/
            </a>
            ) and supplements Section 3 of our{" "}
            <Link href="/terms-of-use#section-3" className={linkClass}>
              Terms of Use
            </Link>
            .
          </p>
        </>
      }
    >
      <section className="pt-2 first:pt-0">
        <h2 id="section-1" className={headingClass}>
          1. General Informational Purpose
        </h2>
        <p>
          All content published on GovCorp News is provided strictly for general news, public-interest awareness, and informational purposes. While we make every reasonable effort to verify facts against public records and official disclosures at the time of publication, all content is provided on an &ldquo;as is&rdquo; basis.
        </p>
      </section>

      <section className="pt-6">
        <h2 id="section-2" className={headingClass}>
          2. Not Financial, Investment, or Legal Advice
        </h2>
        <div className="space-y-3">
          <p>
            Reports covering public sector enterprises, listed companies, quarterly results, tenders, capital markets, RBI/SEBI policy changes, or regulatory announcements do not constitute investment, financial, legal, tax, accounting, or regulatory advice.
          </p>
          <p>
            Readers should independently verify official stock exchange filings, tender documents, and government gazette notifications or consult a qualified professional before making financial, legal, or business decisions.
          </p>
        </div>
      </section>

      <section className="pt-6">
        <h2 id="section-3" className={headingClass}>
          3. Independent Platform Notice
        </h2>
        <p>
          GovCorp News operates independently and is not affiliated with, endorsed by, or acting on behalf of the Government of India, any state government, any Ministry, Public Sector Undertaking (PSU), Central Public Sector Enterprise (CPSE), or private company featured in our coverage unless explicitly labelled otherwise. Trademarks, logos, and corporate names belong to their respective owners and are used strictly for news identification.
        </p>
      </section>

      <section className="pt-6">
        <h2 id="section-4" className={headingClass}>
          4. Accuracy &amp; Time-Sensitive Developments
        </h2>
        <p>
          Public policies, board appointments, procurement schedules, and market data evolve rapidly. Information that was accurate on the published date may later be amended by official corrigenda or subsequent notifications. Refer to our{" "}
          <Link href="/corrections-policy" className={linkClass}>
            Corrections Policy
          </Link>{" "}
          if you spot an outdated or inaccurate reference.
        </p>
      </section>

      <section className="pt-6">
        <h2 id="section-5" className={headingClass}>
          5. External Links &amp; Third-Party Material
        </h2>
        <p>
          Articles may reference or link to government portals, company websites, press releases, or third-party social media embeds for reader context. GovCorp News has no control over the availability, content, accuracy, or privacy practices of external websites. Details of commercial notices and third-party advertisements are set out in our{" "}
          <Link href="/advertising-disclosure" className={linkClass}>
            Advertising and Sponsorship Disclosure
          </Link>{" "}
          and{" "}
          <Link href="/privacy-policy" className={linkClass}>
            Privacy Policy
          </Link>
          .
        </p>
      </section>

      <section className="pt-6">
        <h2 id="section-6" className={headingClass}>
          6. Contact for Clarifications
        </h2>
        <p>
          For questions regarding this Disclaimer or specific published material, please write to{" "}
          <a href={`mailto:${OFFICIAL_EMAIL}`} className={linkClass}>
            {OFFICIAL_EMAIL}
          </a>{" "}
          or reach out through our{" "}
          <Link href="/contact-us" className={linkClass}>
            Contact Us
          </Link>{" "}
          page.
        </p>
      </section>
    </LegalPageLayout>
  );
}
