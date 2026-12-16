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

const PAGE_TITLE = "Privacy Policy";
const PAGE_DESCRIPTION =
  "Learn how GovCorp News collects, uses, protects and handles information from readers, visitors and contributors.";

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  alternates: {
    canonical: "/privacy-policy",
  },
  openGraph: {
    title: `${PAGE_TITLE} | ${SITE_NAME}`,
    description: PAGE_DESCRIPTION,
    url: "/privacy-policy",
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
  { id: "section-1", title: "1. Information We Collect" },
  { id: "section-2", title: "2. How We Use Your Information" },
  { id: "section-3", title: "3. Cookies and Tracking Technologies" },
  { id: "section-4", title: "4. Third-Party Advertising" },
  { id: "section-5", title: "5. Third-Party Websites and External Links" },
  { id: "section-6", title: "6. Sharing of Information" },
  { id: "section-7", title: "7. Data Security" },
  { id: "section-8", title: "8. Data Retention" },
  { id: "section-9", title: "9. Children's Privacy" },
  { id: "section-10", title: "10. Your Privacy Rights" },
  { id: "section-11", title: "11. Privacy and Data Protection Laws" },
  { id: "section-12", title: "12. Changes to This Privacy Policy" },
  { id: "section-13", title: "13. Contact Us" },
];

const headingClass =
  "font-playfair text-xl sm:text-2xl font-bold text-navy tracking-tight mb-3 scroll-mt-24 lg:scroll-mt-32";
const subHeadingClass =
  "font-sans text-base sm:text-lg font-bold text-navy mt-4 mb-2";
const listClass = "list-disc pl-6 space-y-1.5 text-gray-700";
const linkClass =
  "text-navy font-medium underline decoration-saffron/60 underline-offset-2 hover:text-saffron transition-colors break-words";

export default function PrivacyPolicyPage() {
  const jsonLd = getLegalPageStructuredData({
    path: "/privacy-policy",
    name: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    dateModified: "2026-12-16",
  });

  return (
    <LegalPageLayout
      title="Privacy Policy"
      lastUpdated="16 December 2026"
      lastUpdatedIso="2026-12-16"
      breadcrumbLabel="Privacy Policy"
      tocItems={TOC_ITEMS}
      jsonLd={jsonLd}
      intro={
        <>
          <p>
            At GovCorp News (
            <a href={`${CANONICAL_PRODUCTION_URL}/`} className={linkClass}>
              {CANONICAL_PRODUCTION_URL}/
            </a>
            ), we value the privacy of our readers, website visitors, contributors and other individuals who interact with our platform.
          </p>
          <p>
            This Privacy Policy explains how information may be collected, used, stored and shared when you visit or interact with our website. It also explains the choices and rights available to you regarding your personal information.
          </p>
          <p>
            By using our website, you acknowledge the practices described in this Privacy Policy.
          </p>
        </>
      }
    >
      {/* 1. Information We Collect */}
      <section className="pt-2 first:pt-0">
        <h2 id="section-1" className={headingClass}>
          1. Information We Collect
        </h2>
        <p className="mb-3">We may collect information in the following ways:</p>

        <h3 className={subHeadingClass}>A. Information You Provide</h3>
        <p className="mb-2">
          When you contact us, submit a press release, share a news tip or communicate with our editorial team, you may voluntarily provide:
        </p>
        <ul className={listClass}>
          <li>Name and professional designation.</li>
          <li>Email address and contact details.</li>
          <li>Organisation or company name.</li>
          <li>Press releases, documents, photographs and other submitted materials.</li>
          <li>Any additional information included in your communication.</li>
        </ul>

        <h3 className={subHeadingClass}>B. Information Collected Automatically</h3>
        <p className="mb-2">
          When you visit our website, certain technical information may be collected automatically, including:
        </p>
        <ul className={`${listClass} mb-3`}>
          <li>Internet Protocol (IP) address.</li>
          <li>Browser type and version.</li>
          <li>Device and operating system information.</li>
          <li>Pages visited and time spent on the website.</li>
          <li>Referring websites and browsing activity.</li>
          <li>Cookies and similar tracking technologies.</li>
        </ul>
        <p>
          This information may be collected through hosting services, analytics tools and other technologies used to operate and improve our website.
        </p>
      </section>

      {/* 2. How We Use Your Information */}
      <section className="pt-6">
        <h2 id="section-2" className={headingClass}>
          2. How We Use Your Information
        </h2>
        <p className="mb-3">
          Information collected through our website or communications may be used to:
        </p>
        <ul className={listClass}>
          <li>Review and process press releases, news tips and editorial submissions.</li>
          <li>Respond to enquiries and communications.</li>
          <li>Verify information and coordinate with contributors.</li>
          <li>Improve website performance, content and user experience.</li>
          <li>Understand readership patterns and website traffic.</li>
          <li>Maintain website security and prevent unauthorised activity.</li>
          <li>Display advertisements and measure advertising performance.</li>
          <li>Comply with applicable legal and regulatory requirements.</li>
        </ul>
      </section>

      {/* 3. Cookies and Tracking Technologies */}
      <section className="pt-6">
        <h2 id="section-3" className={headingClass}>
          3. Cookies and Tracking Technologies
        </h2>
        <div className="space-y-3">
          <p>
            GovCorp News uses essential browser storage and optional analytics cookies to support core website functionality, security and aggregated readership measurement.
          </p>
          <p>We categorise cookies and browser storage as follows:</p>
          <ul className={listClass}>
            <li>
              <strong>Essential Storage &amp; Security Cookies:</strong> Necessary for core site functionality, authentication sessions on administrative routes, language preferences (such as Hindi translation when selected) and recording your cookie consent preference.
            </li>
            <li>
              <strong>Cloudflare Web Analytics (Cookieless Aggregate Measurement):</strong> Public pages use Cloudflare Web Analytics to measure aggregate audience volume, page performance and Core Web Vitals. Cloudflare Web Analytics operates without analytics cookies, persistent cross-site identifiers or device fingerprinting. Where a visitor chooses <strong>Reject Non-Essential</strong> via our privacy banner or <strong>Cookie Preferences</strong>, Cloudflare Web Analytics is disabled alongside cookie-based analytics.
            </li>
            <li>
              <strong>Google Analytics 4 (Optional Consent-Based Cookie Analytics):</strong> Public pages support Google Analytics 4 (Measurement ID <code className="text-xs font-mono bg-slate-100 px-1 py-0.5 rounded-xs">G-ZY1TQ4CJX1</code>) with Google Consent Mode v2 enabled. Non-essential GA4 tracking and cookies remain denied by default and activate only if you click <strong>Accept Analytics</strong>. When enabled, GA4 helps us understand aggregated page views, article engagement, sessions, device categories and referral sources.
            </li>
            <li>
              <strong>Advertising Cookies &amp; Consent Management (Disabled by Default):</strong> Programmatic third-party advertising storage (<code className="text-xs font-mono bg-slate-100 px-1 py-0.5 rounded-xs">ad_storage</code>, <code className="text-xs font-mono bg-slate-100 px-1 py-0.5 rounded-xs">ad_user_data</code>, <code className="text-xs font-mono bg-slate-100 px-1 py-0.5 rounded-xs">ad_personalization</code>) remains denied and advertising scripts remain disabled unless an advertising service such as Google AdSense is approved and configured. Where programmatic advertising is enabled for visitors in the EEA, UK, or Switzerland, consent will be requested through a Google-certified Consent Management Platform (CMP) rather than relying solely on our basic analytics banner.
            </li>
          </ul>
          <p>
            <strong>No Personal Contact Data in Analytics:</strong> Details submitted through our Contact Us form — including your name, email address, phone number, organisation and enquiry message — as well as administrative and API routes are excluded from and not transmitted to either Google Analytics or Cloudflare Web Analytics.
          </p>
          <p>
            You can grant, reject or withdraw analytics preferences at any time via the <strong>Cookie Preferences</strong> link in the website footer, or manage cookies through your browser settings. For more details on how Google and Cloudflare handle analytics data, visit:{" "}
            <a
              href="https://policies.google.com/technologies/partner-sites"
              target="_blank"
              rel="noopener noreferrer"
              className={linkClass}
            >
              https://policies.google.com/technologies/partner-sites
            </a>{" "}
            and{" "}
            <a
              href="https://www.cloudflare.com/privacypolicy/"
              target="_blank"
              rel="noopener noreferrer"
              className={linkClass}
            >
              https://www.cloudflare.com/privacypolicy/
            </a>
            .
          </p>
        </div>
      </section>

      {/* 4. Third-Party Advertising */}
      <section className="pt-6">
        <h2 id="section-4" className={headingClass}>
          4. Third-Party Advertising
        </h2>
        <div className="space-y-3">
          <p>
            GovCorp News does not currently serve third-party programmatic advertisements, and advertising consent signals remain disabled by default. Where third-party advertising providers such as Google AdSense are integrated and enabled in the future, this policy, our{" "}
            <Link href="/advertising-disclosure" className={linkClass}>
              Advertising and Sponsorship Disclosure
            </Link>
            , and applicable consent controls (including Google-certified CMP / TCF v2.2 messaging for EEA, UK, and Swiss visitors) will apply accordingly.
          </p>
          <p>
            Third-party advertising providers, including Google, may use cookies, web beacons, IP addresses or similar technologies to serve advertisements based on users&apos; previous visits to this website or other websites.
          </p>
          <p>
            Google&apos;s use of advertising cookies enables it and its partners to display advertisements based on a user&apos;s browsing activity, subject to applicable settings and policies.
          </p>
          <p>
            Users may manage or opt out of personalised advertising through Google&apos;s Ads Settings:{" "}
            <a
              href="https://adssettings.google.com/"
              target="_blank"
              rel="noopener noreferrer"
              className={linkClass}
            >
              https://adssettings.google.com/
            </a>
          </p>
          <p>
            Users may also visit:{" "}
            <a
              href="https://www.aboutads.info/"
              target="_blank"
              rel="noopener noreferrer"
              className={linkClass}
            >
              https://www.aboutads.info/
            </a>
          </p>
          <p>
            For more information about how Google uses information from websites and applications that use its services, please visit:{" "}
            <a
              href="https://policies.google.com/technologies/partner-sites"
              target="_blank"
              rel="noopener noreferrer"
              className={linkClass}
            >
              https://policies.google.com/technologies/partner-sites
            </a>
          </p>
          <p>
            GovCorp News does not control the data collection and processing practices of third-party advertising providers. Visitors are encouraged to review the relevant third-party privacy policies.
          </p>
        </div>
      </section>

      {/* 5. Third-Party Websites and External Links */}
      <section className="pt-6">
        <h2 id="section-5" className={headingClass}>
          5. Third-Party Websites and External Links
        </h2>
        <div className="space-y-3">
          <p>
            Our website may contain links to external websites, government portals, company websites, social media platforms and other third-party resources.
          </p>
          <p>
            These websites operate independently and have their own privacy policies and terms of use.
          </p>
          <p>
            GovCorp News is not responsible for the privacy practices, content or security of external websites. We encourage visitors to review the applicable privacy policies before sharing personal information with third-party platforms.
          </p>
        </div>
      </section>

      {/* 6. Sharing of Information */}
      <section className="pt-6">
        <h2 id="section-6" className={headingClass}>
          6. Sharing of Information
        </h2>
        <div className="space-y-3">
          <p>
            GovCorp News may share information where reasonably necessary for website operations, including with:
          </p>
          <ul className={listClass}>
            <li>Website hosting and technical service providers.</li>
            <li>Aggregated analytics providers (Cloudflare Web Analytics for cookieless aggregate traffic/performance measurement unless opted out, and Google Analytics 4 only where analytics consent has been granted, without sharing personal contact form submissions).</li>
            <li>Future advertising partners, where applicable and subject to consent controls.</li>
            <li>Security and maintenance service providers.</li>
          </ul>
          <p>
            Information may also be disclosed where required by applicable law, legal proceedings or a lawful request from an authorised government or regulatory authority.
          </p>
          <p>
            We do not intend to publicly disclose personal contact information provided by contributors unless there is an appropriate purpose or lawful basis for doing so.
          </p>
        </div>
      </section>

      {/* 7. Data Security */}
      <section className="pt-6">
        <h2 id="section-7" className={headingClass}>
          7. Data Security
        </h2>
        <div className="space-y-3">
          <p>
            We take reasonable measures to protect information received through our website and communications against unauthorised access, misuse, alteration or disclosure.
          </p>
          <p>
            However, no method of electronic transmission or internet-based storage is completely secure. Accordingly, we cannot guarantee absolute security of information transmitted or stored online.
          </p>
        </div>
      </section>

      {/* 8. Data Retention */}
      <section className="pt-6">
        <h2 id="section-8" className={headingClass}>
          8. Data Retention
        </h2>
        <div className="space-y-3">
          <p>
            We retain personal information only for as long as reasonably necessary for the purposes described in this Privacy Policy, including editorial communication, website operations, record-keeping and legal compliance.
          </p>
          <p>
            The retention period may vary depending on the nature of the information and the purpose for which it was collected.
          </p>
        </div>
      </section>

      {/* 9. Children's Privacy */}
      <section className="pt-6">
        <h2 id="section-9" className={headingClass}>
          9. Children&apos;s Privacy
        </h2>
        <div className="space-y-3">
          <p>
            GovCorp News is intended for a general audience and is not specifically directed towards children.
          </p>
          <p>
            We do not knowingly seek to collect personal information from children without appropriate authorisation or consent where required by applicable law.
          </p>
          <p>
            If you believe that a child has provided personal information to us inappropriately, please contact us at{" "}
            <a href={`mailto:${OFFICIAL_EMAIL}`} className={linkClass}>
              {OFFICIAL_EMAIL}
            </a>
            .
          </p>
        </div>
      </section>

      {/* 10. Your Privacy Rights */}
      <section className="pt-6">
        <h2 id="section-10" className={headingClass}>
          10. Your Privacy Rights
        </h2>
        <div className="space-y-3">
          <p>
            Subject to applicable laws, individuals may have rights concerning their personal information, including:
          </p>
          <ul className={listClass}>
            <li>The right to request information about personal data being processed.</li>
            <li>The right to request correction of inaccurate or incomplete personal information.</li>
            <li>The right to request deletion of personal information where legally applicable.</li>
            <li>The right to withdraw consent where processing is based on consent.</li>
            <li>The right to raise privacy-related concerns or submit complaints.</li>
          </ul>
          <p>
            Requests may be submitted using the contact details provided below. We may need to verify your identity before processing a request.
          </p>
          <p>
            GovCorp News will handle applicable requests in accordance with the laws and regulations in force.
          </p>
        </div>
      </section>

      {/* 11. Privacy and Data Protection Laws */}
      <section className="pt-6">
        <h2 id="section-11" className={headingClass}>
          11. Privacy and Data Protection Laws
        </h2>
        <div className="space-y-3">
          <p>
            GovCorp News aims to handle personal information in accordance with applicable data protection and privacy laws in India, including the Digital Personal Data Protection Act, 2023, and the rules and provisions applicable to the relevant processing activity.
          </p>
          <p>
            Where applicable, information will be processed in accordance with the legal requirements concerning transparency, lawful processing, security and individual privacy rights.
          </p>
        </div>
      </section>

      {/* 12. Changes to This Privacy Policy */}
      <section className="pt-6">
        <h2 id="section-12" className={headingClass}>
          12. Changes to This Privacy Policy
        </h2>
        <div className="space-y-3">
          <p>
            GovCorp News reserves the right to update or modify this Privacy Policy from time to time to reflect changes in website operations, technologies, advertising practices or applicable legal requirements.
          </p>
          <p>
            Any revisions will be published on this page along with the updated date.
          </p>
          <p>
            Visitors are encouraged to review this page periodically to stay informed about how their information is handled.
          </p>
        </div>
      </section>

      {/* 13. Contact Us */}
      <section className="pt-6">
        <h2 id="section-13" className={headingClass}>
          13. Contact Us
        </h2>
        <p className="mb-3">
          For questions, concerns, requests or complaints relating to this Privacy Policy or the handling of personal information, please contact us:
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
