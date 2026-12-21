import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import prisma from "@/lib/prisma";
import { getPublicArticleWhere } from "@/lib/visibility";
import PageBreadcrumbs from "@/components/public/PageBreadcrumbs";
import {
  SITE_NAME,
  DEFAULT_OG_IMAGE,
  DEFAULT_OG_IMAGE_WIDTH,
  DEFAULT_OG_IMAGE_HEIGHT,
  OFFICIAL_EMAIL,
  getBaseUrl,
  getOrganizationNode,
  buildBreadcrumbList,
  serializeJsonLd,
} from "@/lib/seo";

export const revalidate = 300;

const PAGE_TITLE = "Authors & Editorial Desk";
const PAGE_DESCRIPTION =
  "View contributors, wire agency attributions, and the GovCorp News Editorial Desk responsible for reporting across India's PSUs, policy, and corporate sectors.";

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  alternates: {
    canonical: "/authors",
  },
  openGraph: {
    title: `${PAGE_TITLE} | ${SITE_NAME}`,
    description: PAGE_DESCRIPTION,
    url: "/authors",
    siteName: SITE_NAME,
    images: [
      {
        url: DEFAULT_OG_IMAGE,
        width: DEFAULT_OG_IMAGE_WIDTH,
        height: DEFAULT_OG_IMAGE_HEIGHT,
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

function getAuthorRoleLabel(name: string, slug?: string | null): string {
  const s = (slug || name).toLowerCase().trim();
  if (s === "pti" || s.includes("wire") || s.includes("agency") || s.includes("pib")) {
    return "News Agency / Wire Source";
  }
  if (s.includes("desk") || s.includes("staff")) {
    return "Editorial Desk";
  }
  return "Contributor";
}

export default async function AuthorsDirectoryPage() {
  const publicWhere = getPublicArticleWhere();

  const [authors, deskCount] = await Promise.all([
    prisma.author.findMany({
      where: { slug: { not: null } },
      include: {
        _count: {
          select: {
            articles: {
              where: publicWhere,
            },
          },
        },
      },
      orderBy: { name: "asc" },
    }),
    prisma.article.count({
      where: {
        ...publicWhere,
        authorId: null,
      },
    }),
  ]);

  const baseUrl = getBaseUrl();
  const pageUrl = `${baseUrl}/authors`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      getOrganizationNode(baseUrl),
      {
        "@type": "CollectionPage",
        "@id": `${pageUrl}#webpage`,
        url: pageUrl,
        name: `${PAGE_TITLE} | ${SITE_NAME}`,
        description: PAGE_DESCRIPTION,
        isPartOf: { "@id": `${baseUrl}/#website` },
        publisher: { "@id": `${baseUrl}/#organization` },
        inLanguage: "en-IN",
      },
      buildBreadcrumbList(baseUrl, pageUrl, [
        { name: "Home", path: "/" },
        { name: PAGE_TITLE, path: "/authors" },
      ]),
    ],
  };

  return (
    <div className="w-full bg-background min-h-screen pb-16 font-sans">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />

      <PageBreadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: PAGE_TITLE },
        ]}
      />

      <header className="bg-navy text-white border-b-4 border-saffron">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-9 sm:py-11">
          <div className="max-w-3xl">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-saffron mb-2">
              Newsroom &amp; Attribution Directory
            </p>
            <h1 className="font-playfair text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight">
              {PAGE_TITLE}
            </h1>
            <p className="mt-3 text-base text-slate-200 leading-relaxed">
              GovCorp News attributes published articles transparently to individual contributors, recognised news wire agencies, or the GovCorp News Editorial Desk.
            </p>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8 space-y-8">
        {/* Contributors & Wire Sources Grid */}
        <section aria-labelledby="contributors-heading">
          <div className="flex items-center justify-between pb-2.5 mb-5 border-b-2 border-navy">
            <div className="flex items-center gap-2.5">
              <span className="w-2 h-5 bg-saffron rounded-xs" aria-hidden="true" />
              <h2 id="contributors-heading" className="font-playfair text-2xl font-bold text-navy">
                Published Bylines &amp; Source Profiles
              </h2>
            </div>
            <span className="text-xs font-semibold text-gray-500">
              {authors.length} Active {authors.length === 1 ? "Profile" : "Profiles"}
            </span>
          </div>

          {authors.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {authors.map((author) => {
                const roleLabel = getAuthorRoleLabel(author.name, author.slug);
                const initials = author.name
                  .split(" ")
                  .map((n) => n[0])
                  .join("")
                  .slice(0, 2)
                  .toUpperCase();
                const href = `/author/${author.slug}`;

                return (
                  <article
                    key={author.id}
                    className="bg-white border border-gray-200 border-t-2 border-t-navy rounded-xs p-5 flex flex-col justify-between shadow-2xs"
                  >
                    <div>
                      <div className="flex items-center gap-3.5 mb-3.5">
                        <Link
                          href={href}
                          className="w-14 h-14 rounded-full bg-navy/10 text-navy font-playfair font-bold flex items-center justify-center text-lg border border-navy/20 shrink-0 overflow-hidden"
                          aria-label={`View articles by ${author.name}`}
                        >
                          {author.imageUrl && author.imageUrl.trim() ? (
                            <Image
                              src={author.imageUrl}
                              alt={author.name}
                              width={56}
                              height={56}
                              className="object-cover w-full h-full"
                              unoptimized={author.imageUrl.startsWith("data:")}
                            />
                          ) : (
                            initials
                          )}
                        </Link>
                        <div className="min-w-0">
                          <span className="inline-block px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded-xs bg-navy/5 text-navy border border-navy/15 mb-1">
                            {roleLabel}
                          </span>
                          <h3 className="font-playfair text-lg font-bold text-navy truncate">
                            <Link href={href} className="hover:text-saffron transition-colors">
                              {author.name}
                            </Link>
                          </h3>
                          <p className="text-xs text-gray-500 font-medium">
                            {author._count.articles}{" "}
                            {author._count.articles === 1 ? "Published Article" : "Published Articles"}
                          </p>
                        </div>
                      </div>

                      {author.bio && author.bio.trim() ? (
                        <p className="text-sm text-gray-600 leading-relaxed line-clamp-3">
                          {author.bio.trim()}
                        </p>
                      ) : (
                        <p className="text-xs text-gray-500 italic">
                          Contributor archive on GovCorp News.
                        </p>
                      )}
                    </div>

                    <div className="mt-4 pt-3 border-t border-gray-100">
                      <Link
                        href={href}
                        className="text-xs font-bold text-navy hover:text-saffron transition-colors uppercase tracking-wider"
                      >
                        View Published Articles →
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="bg-white border border-gray-200 rounded-xs p-6 text-sm text-gray-600">
              No individual author profiles are configured yet. Articles are attributed to the Editorial Desk below.
            </div>
          )}
        </section>

        {/* Institutional Editorial Desk Section */}
        <section
          id="editorial-desk"
          aria-labelledby="desk-heading"
          className="bg-white border border-gray-200 border-t-2 border-t-saffron rounded-xs p-6 sm:p-8 scroll-mt-24"
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 mb-4 border-b border-gray-100">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-saffron mb-1">
                Institutional Attribution
              </p>
              <h2 id="desk-heading" className="font-playfair text-2xl font-bold text-navy">
                GovCorp News Editorial Desk
              </h2>
            </div>
            <span className="text-xs font-semibold text-navy bg-slate-50 border border-gray-200 px-3 py-1.5 w-fit">
              {deskCount} {deskCount === 1 ? "Desk Report" : "Desk Reports"} Published
            </span>
          </div>

          <div className="space-y-3 text-sm text-gray-700 leading-relaxed max-w-3xl">
            <p>
              Reports published under the GovCorp News Editorial Desk or Staff attribution are compiled from verified Press Information Bureau (PIB) releases, stock exchange filings, PSU notifications, and official public documents reviewed by our newsroom team.
            </p>
            <p>
              For attribution questions, biographical updates, or correction requests, please review our{" "}
              <Link href="/editorial-policy" className="text-navy font-semibold underline decoration-saffron/60 underline-offset-2 hover:text-saffron">
                Editorial Policy
              </Link>{" "}
              and{" "}
              <Link href="/corrections-policy" className="text-navy font-semibold underline decoration-saffron/60 underline-offset-2 hover:text-saffron">
                Corrections Policy
              </Link>
              , or contact the news desk at{" "}
              <a href={`mailto:${OFFICIAL_EMAIL}`} className="text-navy font-semibold underline decoration-saffron/60 underline-offset-2 hover:text-saffron">
                {OFFICIAL_EMAIL}
              </a>
              .
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
