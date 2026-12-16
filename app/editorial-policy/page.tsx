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

const PAGE_TITLE = "Editorial Policy";
const PAGE_DESCRIPTION =
  "Read GovCorp News editorial standards, independent publisher status, source verification practices, byline policy, and separation of editorial and commercial content.";

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  alternates: {
    canonical: "/editorial-policy",
  },
  openGraph: {
    title: `${PAGE_TITLE} | ${SITE_NAME}`,
    description: PAGE_DESCRIPTION,
    url: "/editorial-policy",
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
  { id: "section-1", title: "1. Independent Publisher Status" },
  { id: "section-2", title: "2. Scope & Editorial Focus" },
  { id: "section-3", title: "3. Verification & Primary Sources" },
  { id: "section-4", title: "4. Bylines, Desk & Agency Attribution" },
  { id: "section-5", title: "5. Press Releases & External Submissions" },
  { id: "section-6", title: "6. Editorial Independence & Commercial Separation" },
  { id: "section-7", title: "7. Corrections, Updates & Reader Feedback" },
];

const headingClass =
  "font-playfair text-xl sm:text-2xl font-bold text-navy tracking-tight mb-3 scroll-mt-24 lg:scroll-mt-32";
const listClass = "list-disc pl-6 space-y-1.5 text-gray-700";
const linkClass =
  "text-navy font-medium underline decoration-saffron/60 underline-offset-2 hover:text-saffron transition-colors break-words";

export default function EditorialPolicyPage() {
  const jsonLd = getLegalPageStructuredData({
    path: "/editorial-policy",
    name: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    dateModified: "2026-12-16",
  });

  return (
    <LegalPageLayout
      title="Editorial Policy"
      lastUpdated="16 December 2026"
      lastUpdatedIso="2026-12-16"
      badgeLabel="Editorial Standards & Independence"
      breadcrumbLabel="Editorial Policy"
      tocItems={TOC_ITEMS}
      jsonLd={jsonLd}
      intro={
        <>
          <p>
            GovCorp News (
            <a href={`${CANONICAL_PRODUCTION_URL}/`} className={linkClass}>
              {CANONICAL_PRODUCTION_URL}/
            </a>
            ) is committed to accurate, clear, and transparent reporting across India&apos;s public sector undertakings (PSUs), Central Public Sector Enterprises (CPSEs), government institutions, and corporate landscape.
          </p>
          <p>
            This Editorial Policy sets out the principles governing how articles are sourced, attributed, reviewed, and separated from commercial content on our platform.
          </p>
        </>
      }
    >
      <section className="pt-2 first:pt-0">
        <h2 id="section-1" className={headingClass}>
          1. Independent Publisher Status
        </h2>
        <div className="space-y-3">
          <p>
            GovCorp News operates as an independent digital news platform. It is not an official publication, mouthpiece, or authorised representative of any government ministry, department, Public Sector Undertaking (PSU), regulatory authority, or corporate organisation unless expressly stated otherwise.
          </p>
          <p>
            Coverage of institutional policies, tenders, leadership appointments, financial announcements, and sector milestones reflects independent journalistic reporting and publicly available disclosures.
          </p>
        </div>
      </section>

      <section className="pt-6">
        <h2 id="section-2" className={headingClass}>
          2. Scope &amp; Editorial Focus
        </h2>
        <p className="mb-3">Our editorial reporting focuses on developments relevant to readers following India&apos;s public and corporate economy, including:</p>
        <ul className={listClass}>
          <li>Public Sector Undertakings (PSUs) and Central Public Sector Enterprises (CPSEs), including board appointments and operational updates.</li>
          <li>Union and state policy frameworks, statutory notifications, and institutional initiatives.</li>
          <li>Core industrial sectors including infrastructure, power and energy, defence production, banking and finance, and allied corporate industries.</li>
          <li>Quarterly financial disclosures, corporate governance updates, and project milestones.</li>
        </ul>
      </section>

      <section className="pt-6">
        <h2 id="section-3" className={headingClass}>
          3. Verification &amp; Primary Sources
        </h2>
        <div className="space-y-3">
          <p>
            Editorial staff rely on verifiable public records and authoritative communications whenever possible, including official releases from the Press Information Bureau (PIB), corporate filings, stock exchange disclosures, regulatory circulars, annual reports, and formal corporate communications statements.
          </p>
          <p>
            Articles may include source attributions and image credits identifying the originating agency, official release, or press kit. Where content reflects institutional announcements or third-party reports, editors seek to distinguish confirmed official facts from commentary or forward-looking statements.
          </p>
        </div>
      </section>

      <section className="pt-6">
        <h2 id="section-4" className={headingClass}>
          4. Bylines, Desk &amp; Agency Attribution
        </h2>
        <div className="space-y-3">
          <p>
            Published reports on GovCorp News carry attribution matching the origin of the article:
          </p>
          <ul className={listClass}>
            <li>
              <strong>Named Contributors:</strong> Articles written or compiled by an individual contributor display that author&apos;s byline and link to their{" "}
              <Link href="/authors" className={linkClass}>
                author profile
              </Link>
              .
            </li>
            <li>
              <strong>GovCorp News Editorial Desk:</strong> Reports synthesised directly from multiple verified official filings, public releases, or newsroom coverage without a single individual byline are attributed to the Editorial Desk.
            </li>
            <li>
              <strong>Wire &amp; Agency Dispatches:</strong> Reports originating from recognised news agencies or official wire services (such as PTI or PIB announcements) are attributed transparently to the originating agency or source rather than misrepresented as original staff exclusives.
            </li>
          </ul>
        </div>
      </section>

      <section className="pt-6">
        <h2 id="section-5" className={headingClass}>
          5. Press Releases &amp; External Submissions
        </h2>
        <div className="space-y-3">
          <p>
            Organisations, corporate communications teams, and readers may submit news tips or press releases through our{" "}
            <Link href="/contact-us" className={linkClass}>
              Contact Us
            </Link>{" "}
            page or by writing to{" "}
            <a href={`mailto:${OFFICIAL_EMAIL}`} className={linkClass}>
              {OFFICIAL_EMAIL}
            </a>
            .
          </p>
          <p>
            Submission of material does not guarantee publication. The editorial team retains sole discretion over acceptance, headline framing, editing for clarity, factual verification, and timing.
          </p>
        </div>
      </section>

      <section className="pt-6">
        <h2 id="section-6" className={headingClass}>
          6. Editorial Independence &amp; Commercial Separation
        </h2>
        <div className="space-y-3">
          <p>
            Editorial decisions are made independently of commercial advertisers, partners, or sponsors. Any future programmatic advertising or paid partnership is clearly distinguished from news reporting.
          </p>
          <p>
            For complete details on how advertising and sponsored placements are labelled and separated, please read our{" "}
            <Link href="/advertising-disclosure" className={linkClass}>
              Advertising and Sponsorship Disclosure
            </Link>
            .
          </p>
        </div>
      </section>

      <section className="pt-6">
        <h2 id="section-7" className={headingClass}>
          7. Corrections, Updates &amp; Reader Feedback
        </h2>
        <div className="space-y-3">
          <p>
            If a factual error or ambiguity is brought to our attention, our editorial team reviews the claim promptly and updates the report in accordance with our{" "}
            <Link href="/corrections-policy" className={linkClass}>
              Corrections Policy
            </Link>
            .
          </p>
          <p>
            Readers may report concerns or factual queries via our{" "}
            <Link href="/contact-us" className={linkClass}>
              Contact Us
            </Link>{" "}
            form or email{" "}
            <a href={`mailto:${OFFICIAL_EMAIL}`} className={linkClass}>
              {OFFICIAL_EMAIL}
            </a>
            .
          </p>
        </div>
      </section>
    </LegalPageLayout>
  );
}
