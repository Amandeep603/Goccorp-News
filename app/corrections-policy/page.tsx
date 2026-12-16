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

const PAGE_TITLE = "Corrections Policy";
const PAGE_DESCRIPTION =
  "Learn how GovCorp News handles factual corrections, clarifications, article updates, and reader correction requests.";

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  alternates: {
    canonical: "/corrections-policy",
  },
  openGraph: {
    title: `${PAGE_TITLE} | ${SITE_NAME}`,
    description: PAGE_DESCRIPTION,
    url: "/corrections-policy",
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
  { id: "section-1", title: "1. Commitment to Factual Accuracy" },
  { id: "section-2", title: "2. Material Corrections vs Minor Edits" },
  { id: "section-3", title: "3. Publication & Update Timestamps" },
  { id: "section-4", title: "4. How to Request a Correction" },
  { id: "section-5", title: "5. Removal & Legal Review Requests" },
];

const headingClass =
  "font-playfair text-xl sm:text-2xl font-bold text-navy tracking-tight mb-3 scroll-mt-24 lg:scroll-mt-32";
const listClass = "list-disc pl-6 space-y-1.5 text-gray-700";
const linkClass =
  "text-navy font-medium underline decoration-saffron/60 underline-offset-2 hover:text-saffron transition-colors break-words";

export default function CorrectionsPolicyPage() {
  const jsonLd = getLegalPageStructuredData({
    path: "/corrections-policy",
    name: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    dateModified: "2026-12-16",
  });

  return (
    <LegalPageLayout
      title="Corrections Policy"
      lastUpdated="16 December 2026"
      lastUpdatedIso="2026-12-16"
      badgeLabel="Accuracy & Accountability"
      breadcrumbLabel="Corrections Policy"
      tocItems={TOC_ITEMS}
      jsonLd={jsonLd}
      intro={
        <>
          <p>
            GovCorp News (
            <a href={`${CANONICAL_PRODUCTION_URL}/`} className={linkClass}>
              {CANONICAL_PRODUCTION_URL}/
            </a>
            ) strives to verify names, designations, dates, figures, and official references prior to publication.
          </p>
          <p>
            When an error occurs in published reporting, we treat correction requests seriously and update inaccurate details openly once verified.
          </p>
        </>
      }
    >
      <section className="pt-2 first:pt-0">
        <h2 id="section-1" className={headingClass}>
          1. Commitment to Factual Accuracy
        </h2>
        <p>
          Accurate attribution of public-sector appointments, ministry notifications, corporate filings, and industry metrics is central to reader trust. When readers, communications officers, or primary sources identify an inaccuracy, our editorial team investigates the discrepancy against authoritative documentation.
        </p>
      </section>

      <section className="pt-6">
        <h2 id="section-2" className={headingClass}>
          2. Material Corrections vs Minor Edits
        </h2>
        <ul className={listClass}>
          <li>
            <strong>Material Corrections &amp; Clarifications:</strong> Substantive errors affecting facts, names, titles, financial figures, or official dates are corrected directly in the article alongside a clear update timestamp (and an editorial clarification note inside the text where context has changed).
          </li>
          <li>
            <strong>Minor Copy Edits:</strong> Typographical fixes, punctuation adjustments, or formatting improvements that do not alter meaning or factual substance may be made without an editorial correction note.
          </li>
          <li>
            <strong>Developing Stories:</strong> When follow-up disclosures are issued by a PSU, ministry, or regulator, articles may be updated with clearly dated new details rather than silently altering historical facts.
          </li>
        </ul>
      </section>

      <section className="pt-6">
        <h2 id="section-3" className={headingClass}>
          3. Publication &amp; Update Timestamps
        </h2>
        <p>
          Every article displays its genuine initial publication date. When an article is materially revised more than ten minutes after initial publication, the article header automatically displays an explicit <strong>Updated</strong> timestamp alongside the original publication date so readers know the version they are reading. We do not artificially refresh old publication dates solely to boost visibility.
        </p>
      </section>

      <section className="pt-6">
        <h2 id="section-4" className={headingClass}>
          4. How to Request a Correction
        </h2>
        <div className="space-y-3">
          <p>To submit a correction request, please include:</p>
          <ul className={listClass}>
            <li>The full URL or headline of the article.</li>
            <li>The exact statement, figure, name, or image requiring review.</li>
            <li>Supporting documentation, an official notice, or a primary reference link where available.</li>
          </ul>
          <p>
            Send requests using our{" "}
            <Link href="/contact-us" className={linkClass}>
              Contact Us
            </Link>{" "}
            form (selecting &ldquo;Article Correction&rdquo;) or write directly to{" "}
            <a href={`mailto:${OFFICIAL_EMAIL}`} className={linkClass}>
              {OFFICIAL_EMAIL}
            </a>
            .
          </p>
        </div>
      </section>

      <section className="pt-6">
        <h2 id="section-5" className={headingClass}>
          5. Removal &amp; Legal Review Requests
        </h2>
        <p>
          Consistent with Section 6 of our{" "}
          <Link href="/terms-of-use#section-6" className={linkClass}>
            Terms of Use
          </Link>
          , requests for content removal, attribution updates, or copyright clarifications are reviewed carefully in line with verified evidence, our{" "}
          <Link href="/editorial-policy" className={linkClass}>
            Editorial Policy
          </Link>
          , and applicable Indian laws.
        </p>
      </section>
    </LegalPageLayout>
  );
}
