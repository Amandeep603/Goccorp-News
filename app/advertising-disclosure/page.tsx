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

const PAGE_TITLE = "Advertising & Sponsorship Disclosure";
const PAGE_DESCRIPTION =
  "Read GovCorp News policies on advertising separation, sponsored content disclosures, programmatic ads, and reader consent choices.";

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  alternates: {
    canonical: "/advertising-disclosure",
  },
  openGraph: {
    title: `${PAGE_TITLE} | ${SITE_NAME}`,
    description: PAGE_DESCRIPTION,
    url: "/advertising-disclosure",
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
  { id: "section-1", title: "1. Separation of Advertising & Editorial Reporting" },
  { id: "section-2", title: "2. Programmatic & Third-Party Advertising" },
  { id: "section-3", title: "3. Sponsored & Partner Content" },
  { id: "section-4", title: "4. Ad Placement & Reader Experience Standards" },
  { id: "section-5", title: "5. Consent & Ad Personalisation Controls" },
  { id: "section-6", title: "6. Advertising & Partnership Enquiries" },
];

const headingClass =
  "font-playfair text-xl sm:text-2xl font-bold text-navy tracking-tight mb-3 scroll-mt-24 lg:scroll-mt-32";
const listClass = "list-disc pl-6 space-y-1.5 text-gray-700";
const linkClass =
  "text-navy font-medium underline decoration-saffron/60 underline-offset-2 hover:text-saffron transition-colors break-words";

export default function AdvertisingDisclosurePage() {
  const jsonLd = getLegalPageStructuredData({
    path: "/advertising-disclosure",
    name: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    dateModified: "2026-12-16",
  });

  return (
    <LegalPageLayout
      title="Advertising & Sponsorship Disclosure"
      lastUpdated="16 December 2026"
      lastUpdatedIso="2026-12-16"
      badgeLabel="Commercial Transparency"
      breadcrumbLabel="Advertising Disclosure"
      tocItems={TOC_ITEMS}
      jsonLd={jsonLd}
      intro={
        <>
          <p>
            GovCorp News (
            <a href={`${CANONICAL_PRODUCTION_URL}/`} className={linkClass}>
              {CANONICAL_PRODUCTION_URL}/
            </a>
            ) maintains a strict boundary between independent journalism and commercial relationships, complementing Section 8 of our{" "}
            <Link href="/terms-of-use#section-8" className={linkClass}>
              Terms of Use
            </Link>{" "}
            and Section 4 of our{" "}
            <Link href="/privacy-policy#section-4" className={linkClass}>
              Privacy Policy
            </Link>
            .
          </p>
        </>
      }
    >
      <section className="pt-2 first:pt-0">
        <h2 id="section-1" className={headingClass}>
          1. Separation of Advertising &amp; Editorial Reporting
        </h2>
        <p>
          Advertisers, commercial sponsors, and partner organisations have no influence over editorial news coverage, headline selection, or editorial conclusions. Commercial revenue supports the operation of the platform without compromising editorial independence as outlined in our{" "}
          <Link href="/editorial-policy" className={linkClass}>
            Editorial Policy
          </Link>
          .
        </p>
      </section>

      <section className="pt-6">
        <h2 id="section-2" className={headingClass}>
          2. Programmatic &amp; Third-Party Advertising
        </h2>
        <div className="space-y-3">
          <p>
            GovCorp News has technical readiness to display automated programmatic advertisements (such as Google AdSense) only when approved and explicitly enabled by the publisher. Programmatic advertisements remain disabled by default until verified and activated.
          </p>
          <p>
            When programmatic advertising is enabled, third-party ad networks act independently to select and serve advertisements. GovCorp News does not endorse products or services shown in automated advertisements and is not responsible for the claims made in third-party ad creatives.
          </p>
        </div>
      </section>

      <section className="pt-6">
        <h2 id="section-3" className={headingClass}>
          3. Sponsored &amp; Partner Content
        </h2>
        <ul className={listClass}>
          <li>
            <strong>Explicit Labelling:</strong> Any article, announcement, or feature produced in partnership with an advertiser or sponsor carries a visible &ldquo;Sponsored Content&rdquo; disclosure banner identifying the sponsoring organisation.
          </li>
          <li>
            <strong>No Disguised Native Ads:</strong> Commercial promotions are never disguised as independent staff news coverage.
          </li>
          <li>
            <strong>Link Transparency:</strong> Paid or sponsored outbound commercial links are marked in line with search engine guidelines (<code className="text-xs font-mono bg-slate-100 px-1 py-0.5 rounded-xs">rel=&quot;sponsored&quot;</code>).
          </li>
        </ul>
      </section>

      <section className="pt-6">
        <h2 id="section-4" className={headingClass}>
          4. Ad Placement &amp; Reader Experience Standards
        </h2>
        <p>
          We do not place advertisements on administrative, authentication, draft, preview, or error pages, nor do we obscure editorial text, menus, or interactive buttons with misleading ad containers. All ad containers are clearly labelled as &ldquo;Advertisement&rdquo;.
        </p>
      </section>

      <section className="pt-6">
        <h2 id="section-5" className={headingClass}>
          5. Consent &amp; Ad Personalisation Controls
        </h2>
        <p>
          Advertising cookies and personalised advertising remain denied unless consent is obtained where legally required (including under Google&apos;s certified Consent Management Platform / TCF framework for visitors in the EEA, UK, and Switzerland once programmatic ads are enabled). Visitors can review cookie details in our{" "}
          <Link href="/privacy-policy#section-3" className={linkClass}>
            Privacy Policy
          </Link>{" "}
          or open <strong>Cookie Preferences</strong> from the footer at any time.
        </p>
      </section>

      <section className="pt-6">
        <h2 id="section-6" className={headingClass}>
          6. Advertising &amp; Partnership Enquiries
        </h2>
        <p>
          Organisations, media agencies, and public-sector communications teams interested in display advertising or compliant commercial partnerships may contact us via{" "}
          <Link href="/contact-us" className={linkClass}>
            Contact Us
          </Link>{" "}
          (select &ldquo;Advertising and Partnerships&rdquo;) or write to{" "}
          <a href={`mailto:${OFFICIAL_EMAIL}`} className={linkClass}>
            {OFFICIAL_EMAIL}
          </a>
          .
        </p>
      </section>
    </LegalPageLayout>
  );
}
