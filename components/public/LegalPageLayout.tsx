import React from "react";
import Link from "next/link";
import PageBreadcrumbs from "./PageBreadcrumbs";
import LegalTocNav from "./LegalTocNav";
import { serializeJsonLd } from "@/lib/seo";

export interface LegalTocItem {
  id: string;
  title: string;
}

interface LegalPageLayoutProps {
  title: string;
  lastUpdated: string;
  lastUpdatedIso?: string;
  badgeLabel?: string;
  breadcrumbLabel: string;
  intro: React.ReactNode;
  tocItems: LegalTocItem[];
  children: React.ReactNode;
  jsonLd: Record<string, unknown>;
}

export default function LegalPageLayout({
  title,
  lastUpdated,
  lastUpdatedIso = "2026-11-25",
  badgeLabel = "GovCorp News Policy & Governance",
  breadcrumbLabel,
  intro,
  tocItems,
  children,
  jsonLd,
}: LegalPageLayoutProps) {
  return (
    <div id="legal-top" className="w-full bg-background min-h-screen pb-16 font-sans">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />

      <PageBreadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: breadcrumbLabel },
        ]}
      />

      {/* Compact Editorial Legal Header */}
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-9">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <div className="flex items-center gap-2.5 mb-2">
                <span className="w-2 h-5 bg-saffron rounded-xs" aria-hidden="true" />
                <span className="text-xs font-bold uppercase tracking-wider text-navy">
                  {badgeLabel}
                </span>
              </div>
              <h1 className="font-playfair text-3xl sm:text-4xl font-extrabold text-navy tracking-tight">
                {title}
              </h1>
            </div>
            <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-slate-50 border border-gray-200 text-xs sm:text-sm text-gray-700 font-medium w-fit">
              <span className="text-gray-500">Last Updated:</span>
              <time dateTime={lastUpdatedIso} className="font-semibold text-navy">
                {lastUpdated}
              </time>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content + Sticky Desktop / Collapsible Mobile TOC */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8">
        {/* Mobile Collapsible TOC */}
        <div className="lg:hidden mb-6">
          <LegalTocNav title={title} items={tocItems} variant="mobile" />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Desktop Sticky Table of Contents */}
          <aside className="hidden lg:block lg:col-span-4 xl:col-span-3 lg:sticky lg:top-32">
            <LegalTocNav title={title} items={tocItems} variant="desktop" />
          </aside>

          {/* Legal Document Body */}
          <article className="lg:col-span-8 xl:col-span-9 bg-white border border-gray-200 border-t-2 border-t-navy rounded-xs p-6 sm:p-8 lg:p-10">
            <div className="max-w-3xl text-gray-700 text-[15px] sm:text-base leading-[1.75] space-y-8">
              {/* Intro */}
              <div className="pb-6 border-b border-gray-200 space-y-4">
                {intro}
              </div>

              {/* Numbered Sections */}
              <div className="space-y-8 divide-y divide-gray-200">
                {children}
              </div>

              {/* Closing Attribution & Back to Top */}
              <div className="pt-6 border-t border-gray-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-sm text-gray-600">
                <div>
                  <p className="font-semibold text-navy">GovCorp News</p>
                  <p>Covering developments across India&apos;s public and corporate sectors.</p>
                </div>
                <div className="flex items-center gap-4 text-xs font-semibold">
                  <Link
                    href="/contact-us"
                    className="text-navy hover:text-saffron transition-colors"
                  >
                    Contact Us
                  </Link>
                  <a
                    href="#legal-top"
                    className="px-3 py-1.5 border border-gray-300 text-navy hover:border-navy transition-colors"
                  >
                    Back to Top ↑
                  </a>
                </div>
              </div>
            </div>
          </article>
        </div>
      </main>
    </div>
  );
}
