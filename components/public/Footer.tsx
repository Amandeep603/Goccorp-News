"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Mail, ExternalLink } from "lucide-react";
import { OFFICIAL_EMAIL, OFFICIAL_LINKEDIN_URL } from "@/lib/seo";
import { OPEN_COOKIE_PREFERENCES_EVENT } from "@/lib/analytics";

const COMPANY_LINKS = [
  { label: "About Us", href: "/about-us" },
  { label: "Authors & Desk", href: "/authors" },
  { label: "Editorial Policy", href: "/editorial-policy" },
  { label: "Corrections Policy", href: "/corrections-policy" },
  { label: "Contact Us", href: "/contact-us" },
];

const POLICY_LINKS = [
  { label: "Disclaimer", href: "/disclaimer" },
  { label: "Advertising Disclosure", href: "/advertising-disclosure" },
  { label: "Privacy Policy", href: "/privacy-policy" },
  { label: "Terms of Use", href: "/terms-of-use" },
];

const NEWS_SECTIONS = [
  { label: "Companies", href: "/companies" },
  { label: "Sectors", href: "/sectors" },
  { label: "Government", href: "/government" },
  { label: "Market", href: "/market" },
];

const linkClass =
  "inline-flex items-center text-sm text-slate-300 hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron focus-visible:ring-offset-2 focus-visible:ring-offset-navy rounded-xs py-0.5";

export default function Footer() {
  const pathname = usePathname();

  if (pathname?.startsWith("/admin")) {
    return null;
  }

  const currentYear = new Date().getFullYear();

  return (
    <footer className="w-full bg-navy text-slate-200 font-sans border-t border-white/10">
      {/* Main Footer Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8 lg:gap-10">
          {/* Column 1 — Brand */}
          <div className="lg:col-span-4 flex flex-col items-start">
            <Link
              href="/"
              aria-label="GovCorp News Homepage"
              className="inline-flex items-center bg-white px-3 py-1.5 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron focus-visible:ring-offset-2 focus-visible:ring-offset-navy notranslate"
              translate="no"
            >
              <Image
                src="/logo.png"
                alt="GovCorp News"
                width={150}
                height={54}
                className="h-8 w-auto object-contain"
                unoptimized
              />
            </Link>
            <p className="mt-4 text-sm font-semibold text-white tracking-tight">
              India&apos;s PSU &amp; Corporate News Network
            </p>
            <p className="mt-1.5 text-sm text-slate-300 leading-relaxed max-w-xs">
              Covering developments across India&apos;s public and corporate sectors.
            </p>
          </div>

          {/* Column 2 — Company */}
          <nav aria-label="Company" className="lg:col-span-2">
            <h2 className="text-white text-xs font-semibold tracking-wider uppercase pb-2.5 mb-3.5 border-b border-white/15">
              Company
            </h2>
            <ul className="space-y-2">
              {COMPANY_LINKS.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className={linkClass}>
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {/* Column 3 — News Sections */}
          <nav aria-label="News Sections" className="lg:col-span-2">
            <h2 className="text-white text-xs font-semibold tracking-wider uppercase pb-2.5 mb-3.5 border-b border-white/15">
              News Sections
            </h2>
            <ul className="space-y-2">
              {NEWS_SECTIONS.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className={linkClass}>
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {/* Column 4 — News Desk */}
          <div className="lg:col-span-4">
            <h2 className="text-white text-xs font-semibold tracking-wider uppercase pb-2.5 mb-3.5 border-b border-white/15">
              News Desk
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Have a news update, official announcement or press release?
            </p>

            <div className="mt-3.5">
              <a
                href={`mailto:${OFFICIAL_EMAIL}`}
                aria-label={`Email News Desk at ${OFFICIAL_EMAIL}`}
                className="inline-flex items-center gap-2 text-sm font-medium text-white hover:text-saffron transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron focus-visible:ring-offset-2 focus-visible:ring-offset-navy rounded-xs"
              >
                <Mail className="w-4 h-4 text-saffron shrink-0" aria-hidden="true" />
                <span className="underline decoration-white/30 underline-offset-4 hover:decoration-saffron">
                  {OFFICIAL_EMAIL}
                </span>
              </a>
            </div>

            <div className="mt-4 pt-4 border-t border-white/10">
              <a
                href={OFFICIAL_LINKEDIN_URL}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Follow GovCorp News on LinkedIn (opens in a new tab)"
                className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-sm bg-white/10 hover:bg-white/15 border border-white/15 text-sm font-medium text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron focus-visible:ring-offset-2 focus-visible:ring-offset-navy"
              >
                <svg
                  className="w-4 h-4 fill-current text-white shrink-0"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z" />
                </svg>
                <span>Follow us on LinkedIn</span>
                <ExternalLink className="w-3.5 h-3.5 text-slate-300 shrink-0" aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Copyright Strip */}
      <div className="border-t border-white/10 bg-[#071B4B]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-300">
          <p>
            © {currentYear}{" "}
            <span className="notranslate font-medium text-white" translate="no">
              GovCorp News
            </span>
            . All rights reserved.
          </p>
          <div className="flex flex-wrap items-center justify-center sm:justify-end gap-x-4 gap-y-1 text-slate-300/90">
            <nav aria-label="Legal and Compliance Policies" className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
              {POLICY_LINKS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="hover:text-white underline decoration-white/25 underline-offset-4 hover:decoration-saffron transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron rounded-xs"
                >
                  {item.label}
                </Link>
              ))}
            </nav>
            <button
              type="button"
              onClick={() => window.dispatchEvent(new Event(OPEN_COOKIE_PREFERENCES_EVENT))}
              className="underline decoration-white/30 underline-offset-4 hover:text-white hover:decoration-saffron transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron rounded-xs"
            >
              Cookie Preferences
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
