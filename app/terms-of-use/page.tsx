import type { Metadata } from "next";
import Link from "next/link";
import LegalPageLayout, { type LegalTocItem } from "@/components/public/LegalPageLayout";
import {
  SITE_NAME,
  DEFAULT_OG_IMAGE,
  OFFICIAL_EMAIL,
  OFFICIAL_LINKEDIN_URL,
  CANONICAL_PRODUCTION_URL,
  getLegalPageStructuredData,
} from "@/lib/seo";

const PAGE_TITLE = "Terms of Use";
const PAGE_DESCRIPTION =
  "Read the terms governing access to GovCorp News, editorial content, copyright, submissions and website usage.";

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  alternates: {
    canonical: "/terms-of-use",
  },
  openGraph: {
    title: `${PAGE_TITLE} | ${SITE_NAME}`,
    description: PAGE_DESCRIPTION,
    url: "/terms-of-use",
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

const TOC_ITEMS: LegalTocItem[] = [
  { id: "section-1", title: "1. About GovCorp News" },
  { id: "section-2", title: "2. Use of Website" },
  { id: "section-3", title: "3. Content and Editorial Disclaimer" },
  { id: "section-4", title: "4. Copyright and Intellectual Property" },
  { id: "section-5", title: "5. Press Releases and User Submissions" },
  { id: "section-6", title: "6. Accuracy, Corrections and Removal Requests" },
  { id: "section-7", title: "7. Third-Party Links and References" },
  { id: "section-8", title: "8. Advertising and Sponsored Content" },
  { id: "section-9", title: "9. Limitation of Liability" },
  { id: "section-10", title: "10. Privacy" },
  { id: "section-11", title: "11. Changes to These Terms" },
  { id: "section-12", title: "12. Governing Law and Jurisdiction" },
  { id: "section-13", title: "13. Contact Us" },
];

const headingClass =
  "font-playfair text-xl sm:text-2xl font-bold text-navy tracking-tight mb-3 scroll-mt-24 lg:scroll-mt-32";
const listClass = "list-disc pl-6 space-y-1.5 text-gray-700";
const linkClass =
  "text-navy font-medium underline decoration-saffron/60 underline-offset-2 hover:text-saffron transition-colors break-words";

export default function TermsOfUsePage() {
  const jsonLd = getLegalPageStructuredData({
    path: "/terms-of-use",
    name: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    dateModified: "2026-11-25",
  });

  return (
    <LegalPageLayout
      title="Terms of Use"
      lastUpdated="25 November 2026"
      breadcrumbLabel="Terms of Use"
      tocItems={TOC_ITEMS}
      jsonLd={jsonLd}
      intro={
        <>
          <p>
            Welcome to GovCorp News (
            <a href={`${CANONICAL_PRODUCTION_URL}/`} className={linkClass}>
              {CANONICAL_PRODUCTION_URL}/
            </a>
            ).
          </p>
          <p>
            These Terms of Use govern your access to and use of the GovCorp News website, its articles, features and other published content.
          </p>
          <p>
            By accessing or using this website, you agree to comply with these Terms. If you do not agree with any part of these Terms, please discontinue using the website.
          </p>
        </>
      }
    >
      {/* 1. About GovCorp News */}
      <section className="pt-2 first:pt-0">
        <h2 id="section-1" className={headingClass}>
          1. About GovCorp News
        </h2>
        <div className="space-y-3">
          <p>
            GovCorp News is a digital news platform covering developments across India&apos;s public sector, government institutions and corporate landscape.
          </p>
          <p>
            Our coverage includes Public Sector Undertakings (PSUs), Central Public Sector Enterprises (CPSEs), government policies, infrastructure, energy, defence, finance, business and industry.
          </p>
          <p>
            GovCorp News operates as an independent digital news platform and is not an official publication or representative of any government department, ministry, public sector undertaking or corporate organisation unless expressly stated otherwise.
          </p>
        </div>
      </section>

      {/* 2. Use of Website */}
      <section className="pt-6">
        <h2 id="section-2" className={headingClass}>
          2. Use of Website
        </h2>
        <div className="space-y-3">
          <p>
            Visitors may access and use GovCorp News for personal, informational and lawful purposes.
          </p>
          <p>By using this website, you agree that you will not:</p>
          <ul className={listClass}>
            <li>Use the website for any unlawful or fraudulent purpose.</li>
            <li>Attempt to gain unauthorised access to the website, its servers or related systems.</li>
            <li>Interfere with the website&apos;s functionality, security or availability.</li>
            <li>Introduce malicious software, viruses or harmful code.</li>
            <li>Copy, reproduce or distribute website content without appropriate permission.</li>
            <li>Use automated systems to scrape, extract or collect website content without prior authorisation.</li>
            <li>Misrepresent your identity or affiliation when communicating with GovCorp News.</li>
          </ul>
          <p>
            We reserve the right to restrict or suspend access where misuse or a violation of these Terms is identified.
          </p>
        </div>
      </section>

      {/* 3. Content and Editorial Disclaimer */}
      <section className="pt-6">
        <h2 id="section-3" className={headingClass}>
          3. Content and Editorial Disclaimer
        </h2>
        <div className="space-y-3">
          <p>
            GovCorp News publishes news articles, reports, updates, announcements and other informational content relating to government, public sector and corporate developments.
          </p>
          <p>
            While we make reasonable efforts to ensure that published information is accurate and reliable, we do not guarantee that all content will be complete, current or free from errors.
          </p>
          <p>
            Information may be based on official press releases, public statements, government announcements, regulatory disclosures, company communications and other sources considered relevant by our editorial team.
          </p>
          <p>
            Readers are advised to independently verify important information before making financial, business, legal or other decisions based on content published on this website.
          </p>
          <p>
            GovCorp News reserves editorial discretion over the selection, modification, publication and removal of content. For full details, see our{" "}
            <Link href="/editorial-policy" className={linkClass}>
              Editorial Policy
            </Link>{" "}
            and{" "}
            <Link href="/disclaimer" className={linkClass}>
              Disclaimer
            </Link>
            .
          </p>
        </div>
      </section>

      {/* 4. Copyright and Intellectual Property */}
      <section className="pt-6">
        <h2 id="section-4" className={headingClass}>
          4. Copyright and Intellectual Property
        </h2>
        <div className="space-y-3">
          <p>
            Unless otherwise stated, the original content published on GovCorp News, including articles, headlines, written material, website design, logos and other original elements, is protected by applicable intellectual property and copyright laws.
          </p>
          <p>You may:</p>
          <ul className={listClass}>
            <li>Access and read articles for personal and informational purposes.</li>
            <li>Share article links through social media, email and other communication channels.</li>
            <li>Quote brief excerpts with appropriate attribution and a link to the original article, subject to applicable copyright law.</li>
          </ul>
          <p>You may not:</p>
          <ul className={listClass}>
            <li>Reproduce or republish complete articles without prior written permission.</li>
            <li>Copy or commercially distribute website content without authorisation.</li>
            <li>Modify or present our original content as your own.</li>
            <li>Use GovCorp News branding, logos or other intellectual property without permission.</li>
          </ul>
          <p>
            For permissions or copyright-related enquiries, contact{" "}
            <a href={`mailto:${OFFICIAL_EMAIL}`} className={linkClass}>
              {OFFICIAL_EMAIL}
            </a>
            .
          </p>
        </div>
      </section>

      {/* 5. Press Releases and User Submissions */}
      <section className="pt-6">
        <h2 id="section-5" className={headingClass}>
          5. Press Releases and User Submissions
        </h2>
        <div className="space-y-3">
          <p>
            GovCorp News welcomes press releases, official announcements, media statements, news tips and organisational updates from government organisations, PSUs, corporate entities, public relations professionals and other contributors.
          </p>
          <p>By submitting content to GovCorp News, you confirm that:</p>
          <ul className={listClass}>
            <li>You are authorised to submit the material or have the necessary rights and permissions.</li>
            <li>The information provided is accurate to the best of your knowledge.</li>
            <li>The submission does not knowingly infringe the rights of any third party.</li>
            <li>You have obtained permission for any photographs, documents or other copyrighted material included in the submission, where required.</li>
          </ul>
          <p>Submitting material does not guarantee publication.</p>
          <p>
            GovCorp News retains editorial discretion to review, edit, reject, publish or remove submitted material, including for reasons of accuracy, relevance, legal compliance, editorial standards or space constraints.
          </p>
          <p>
            We may contact contributors to verify information or request clarification before publication.
          </p>
        </div>
      </section>

      {/* 6. Accuracy, Corrections and Removal Requests */}
      <section className="pt-6">
        <h2 id="section-6" className={headingClass}>
          6. Accuracy, Corrections and Removal Requests
        </h2>
        <div className="space-y-3">
          <p>
            We make reasonable efforts to maintain accuracy and reliability in our reporting.
          </p>
          <p>
            If you identify a factual error, misleading statement or content-related concern in an article, you may contact our editorial team with:
          </p>
          <ul className={listClass}>
            <li>The article URL.</li>
            <li>A clear description of the concern.</li>
            <li>Supporting documents or relevant information, where available.</li>
          </ul>
          <p>
            We will review legitimate requests and determine whether a correction, clarification, update or removal is appropriate.
          </p>
          <p>
            GovCorp News reserves the right to make editorial decisions in accordance with applicable laws and journalistic standards, as further explained in our{" "}
            <Link href="/corrections-policy" className={linkClass}>
              Corrections Policy
            </Link>
            .
          </p>
        </div>
      </section>

      {/* 7. Third-Party Links and References */}
      <section className="pt-6">
        <h2 id="section-7" className={headingClass}>
          7. Third-Party Links and References
        </h2>
        <div className="space-y-3">
          <p>
            Our website may contain links to external websites, government portals, company websites, social media platforms and other third-party resources.
          </p>
          <p>These links are provided for information and reference purposes.</p>
          <p>
            GovCorp News does not control or guarantee the accuracy, availability, security or content of external websites. Accessing third-party websites is at your own discretion and subject to their respective terms and policies.
          </p>
        </div>
      </section>

      {/* 8. Advertising and Sponsored Content */}
      <section className="pt-6">
        <h2 id="section-8" className={headingClass}>
          8. Advertising and Sponsored Content
        </h2>
        <div className="space-y-3">
          <p>
            GovCorp News may display advertisements through third-party advertising providers, including Google AdSense, where applicable.
          </p>
          <p>
            Advertisements displayed on the website may be served and managed by external advertising partners.
          </p>
          <p>
            The presence of an advertisement does not necessarily constitute an endorsement or recommendation by GovCorp News of the advertised product, service, company or organisation.
          </p>
          <p>
            Any sponsored content, paid promotions or commercial collaborations, where published, should be appropriately identified in accordance with our{" "}
            <Link href="/advertising-disclosure" className={linkClass}>
              Advertising and Sponsorship Disclosure
            </Link>
            .
          </p>
        </div>
      </section>

      {/* 9. Limitation of Liability */}
      <section className="pt-6">
        <h2 id="section-9" className={headingClass}>
          9. Limitation of Liability
        </h2>
        <div className="space-y-3">
          <p>
            To the extent permitted by applicable law, GovCorp News shall not be liable for any direct, indirect, incidental or consequential loss arising from:
          </p>
          <ul className={listClass}>
            <li>The use of or inability to access the website.</li>
            <li>Reliance on information published on the website.</li>
            <li>Errors, omissions or inaccuracies in published content.</li>
            <li>Temporary interruptions, technical failures or website unavailability.</li>
            <li>The content, products or services of third-party websites.</li>
          </ul>
          <p>
            Nothing in these Terms excludes liability that cannot legally be excluded under applicable law.
          </p>
        </div>
      </section>

      {/* 10. Privacy */}
      <section className="pt-6">
        <h2 id="section-10" className={headingClass}>
          10. Privacy
        </h2>
        <div className="space-y-3">
          <p>
            Your use of GovCorp News is also subject to our{" "}
            <Link href="/privacy-policy" className={linkClass}>
              Privacy Policy
            </Link>
            , which explains how information may be collected, used and handled.
          </p>
          <p>
            Please review our Privacy Policy:{" "}
            <Link href="/privacy-policy" className={linkClass}>
              {CANONICAL_PRODUCTION_URL}/privacy-policy
            </Link>
          </p>
        </div>
      </section>

      {/* 11. Changes to These Terms */}
      <section className="pt-6">
        <h2 id="section-11" className={headingClass}>
          11. Changes to These Terms
        </h2>
        <div className="space-y-3">
          <p>
            GovCorp News reserves the right to revise, update or modify these Terms of Use at any time.
          </p>
          <p>
            Updated Terms will be published on this page with the revised date. Continued use of the website after changes are published will be subject to the updated Terms, to the extent permitted by applicable law.
          </p>
        </div>
      </section>

      {/* 12. Governing Law and Jurisdiction */}
      <section className="pt-6">
        <h2 id="section-12" className={headingClass}>
          12. Governing Law and Jurisdiction
        </h2>
        <div className="space-y-3">
          <p>
            These Terms of Use shall be governed by and interpreted in accordance with the laws of India.
          </p>
          <p>
            Any disputes arising from the use of this website shall be subject to the jurisdiction of the competent courts in India, subject to applicable law.
          </p>
        </div>
      </section>

      {/* 13. Contact Us */}
      <section className="pt-6">
        <h2 id="section-13" className={headingClass}>
          13. Contact Us
        </h2>
        <p className="mb-3">
          For questions, permissions, copyright enquiries, corrections or concerns relating to these Terms of Use, please contact:
        </p>
        <div className="bg-gray-50 border border-gray-200 rounded-sm p-4 space-y-1.5 text-sm">
          <p className="font-semibold text-navy">GovCorp News</p>
          <p>
            Email:{" "}
            <a href={`mailto:${OFFICIAL_EMAIL}`} className={linkClass}>
              {OFFICIAL_EMAIL}
            </a>
          </p>
          <p>
            Website:{" "}
            <a href={`${CANONICAL_PRODUCTION_URL}/`} className={linkClass}>
              {CANONICAL_PRODUCTION_URL}/
            </a>
          </p>
          <p>
            LinkedIn:{" "}
            <a
              href={OFFICIAL_LINKEDIN_URL}
              target="_blank"
              rel="noopener noreferrer"
              className={linkClass}
            >
              {OFFICIAL_LINKEDIN_URL}
            </a>
          </p>
        </div>
      </section>
    </LegalPageLayout>
  );
}
