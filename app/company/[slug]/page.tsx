import Image from "next/image";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import type { Metadata } from "next";
import prisma from "@/lib/prisma";
import { getPublicArticleWhere } from "@/lib/visibility";
import ArticleCard from "@/components/public/ArticleCard";
import {
  DEFAULT_OG_IMAGE,
  SITE_NAME,
  buildBreadcrumbList,
  getAbsoluteUrl,
  getBaseUrl,
  getOrganizationNode,
  serializeJsonLd,
} from "@/lib/seo";

export const revalidate = 300;

interface CompanyPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string }>;
}

const ITEMS_PER_PAGE = 8;

export async function generateMetadata({
  params,
  searchParams,
}: CompanyPageProps): Promise<Metadata> {
  const { slug: rawSlug } = await params;
  const { page: rawPage } = await searchParams;
  const slug = decodeURIComponent(rawSlug).toLowerCase().trim();
  const pageNum = Math.max(1, parseInt(rawPage || "1", 10) || 1);

  const company = await prisma.company.findUnique({
    where: { slug },
  });

  if (!company) {
    notFound();
  }

  const totalArticles = await prisma.article.count({
    where: {
      ...getPublicArticleWhere(),
      companyId: company.id,
    },
  });
  const totalPages = Math.max(1, Math.ceil(totalArticles / ITEMS_PER_PAGE));
  const shouldNoIndex = totalArticles === 0 || pageNum > totalPages;

  const baseTitle = company.sector
    ? `${company.name} (${company.sector}) News & Updates`
    : `${company.name} News & Updates`;
  const title = pageNum > 1 ? `${baseTitle} — Page ${pageNum}` : baseTitle;
  const description = company.sector
    ? `Latest official announcements, board decisions, financial results, and sectoral coverage of ${company.name} (${company.sector}) on ${SITE_NAME}.`
    : `Latest official news, leadership updates, tenders, and developments from ${company.name} on ${SITE_NAME}.`;
  const baseCanonical = `/company/${company.slug}`;
  const canonicalUrl = pageNum > 1 ? `${baseCanonical}?page=${pageNum}` : baseCanonical;
  const ogImageUrl = company.logoUrl || DEFAULT_OG_IMAGE;

  return {
    title,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    ...(shouldNoIndex ? { robots: { index: false, follow: true } } : {}),
    openGraph: {
      title: `${title} | ${SITE_NAME}`,
      description,
      url: canonicalUrl,
      siteName: SITE_NAME,
      type: "website",
      images: [
        {
          url: ogImageUrl,
          alt: `${company.name} | ${SITE_NAME}`,
        },
      ],
      locale: "en_IN",
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} | ${SITE_NAME}`,
      description,
      images: [ogImageUrl],
    },
  };
}

export default async function CompanyProfilePage({
  params,
  searchParams,
}: CompanyPageProps) {
  const { slug: rawSlug } = await params;
  const { page: rawPage } = await searchParams;

  if (rawPage === "1") {
    const cleanSlug = decodeURIComponent(rawSlug).toLowerCase().trim();
    permanentRedirect(`/company/${cleanSlug}`);
  }

  const slug = decodeURIComponent(rawSlug).toLowerCase().trim();
  const company = await prisma.company.findUnique({
    where: { slug },
  });

  if (!company) {
    notFound();
  }

  const whereClause = {
    ...getPublicArticleWhere(),
    companyId: company.id,
  };

  const totalArticles = await prisma.article.count({ where: whereClause });
  const totalPages = Math.max(1, Math.ceil(totalArticles / ITEMS_PER_PAGE));
  const currentPage = Math.max(
    1,
    Math.min(totalPages, parseInt(rawPage || "1", 10) || 1)
  );
  const skip = (currentPage - 1) * ITEMS_PER_PAGE;

  const articles = await prisma.article.findMany({
    where: whereClause,
    include: {
      category: true,
      company: true,
      author: true,
    },
    orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
    skip,
    take: ITEMS_PER_PAGE,
  });

  const initials = company.name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 3)
    .toUpperCase();

  const baseUrl = getBaseUrl();
  const companyUrl = `${baseUrl}/company/${company.slug}`;
  const companyJsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      getOrganizationNode(baseUrl),
      {
        "@type": "CollectionPage",
        "@id": `${companyUrl}#webpage`,
        url: companyUrl,
        name: `${company.name} News & Updates | ${SITE_NAME}`,
        isPartOf: { "@id": `${baseUrl}/#website` },
        mainEntity: {
          "@type": "Organization",
          "@id": `${companyUrl}#company`,
          name: company.name,
          url: companyUrl,
          ...(company.logoUrl ? { logo: getAbsoluteUrl(company.logoUrl) } : {}),
        },
        inLanguage: "en-IN",
      },
      buildBreadcrumbList(baseUrl, companyUrl, [
        { name: "Home", path: "/" },
        { name: "Companies", path: "/companies" },
        { name: company.name, path: `/company/${company.slug}` },
      ]),
    ],
  };

  return (
    <div className="w-full bg-background min-h-screen pb-20 font-sans">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(companyJsonLd) }}
      />

      {/* Company Masthead */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
          <nav aria-label="Breadcrumb" className="mb-6">
            <ol className="flex items-center space-x-2 text-xs sm:text-sm text-gray-500">
              <li>
                <Link href="/" className="hover:text-navy hover:underline transition-colors">
                  Home
                </Link>
              </li>
              <li>
                <span className="text-gray-300">/</span>
              </li>
              <li>
                <Link href="/companies" className="hover:text-navy hover:underline transition-colors">
                  Companies
                </Link>
              </li>
              <li>
                <span className="text-gray-300">/</span>
              </li>
              <li className="font-medium text-gray-800">{company.name}</li>
            </ol>
          </nav>

          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6">
            <div className="shrink-0">
              {company.logoUrl ? (
                <div className="relative w-20 h-20 rounded-xl overflow-hidden border border-gray-200 bg-white shadow-xs">
                  <Image
                    src={company.logoUrl}
                    alt={`${company.name} logo`}
                    fill
                    className="object-contain p-2"
                    sizes="80px"
                  />
                </div>
              ) : (
                <div className="w-20 h-20 rounded-xl bg-navy/10 text-navy font-playfair font-bold flex items-center justify-center text-xl border border-navy/20">
                  {initials}
                </div>
              )}
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2.5 flex-wrap mb-2">
                {company.sector && (
                  <span className="px-2.5 py-0.5 text-xs font-bold uppercase tracking-wider rounded-full bg-saffron/10 text-saffron border border-saffron/20">
                    {company.sector}
                  </span>
                )}
                <span className="text-xs text-gray-500 font-medium">
                  {totalArticles} {totalArticles === 1 ? "Published Story" : "Published Stories"}
                </span>
              </div>

              <h1 className="font-playfair text-3xl sm:text-4xl font-extrabold text-navy tracking-tight">
                {company.name}
              </h1>
            </div>
          </div>
        </div>
      </div>

      {/* Articles Feed */}
      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 mt-8">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <span className="w-2.5 h-6 bg-saffron rounded-xs" />
            <h2 className="font-playfair text-2xl sm:text-3xl font-bold text-navy tracking-tight">
              Coverage &amp; News Archive
            </h2>
          </div>
          <span className="text-xs text-gray-500 font-medium">
            Page {currentPage} of {totalPages}
          </span>
        </div>

        {articles.length === 0 ? (
          <div className="bg-white rounded-xl border border-gray-200 p-8 text-center text-sm text-gray-500">
            No published news stories found for {company.name} yet.
          </div>
        ) : (
          <div className="bg-white border border-gray-200 rounded-xs px-4 sm:px-6 py-1">
            {articles.map((article) => (
              <ArticleCard key={article.id} article={article} />
            ))}
          </div>
        )}

        {/* Crawlable Pagination */}
        {totalPages > 1 && (
          <nav
            aria-label="Pagination"
            className="mt-8 flex items-center justify-between gap-2 text-xs font-semibold"
          >
            {currentPage > 1 ? (
              <Link
                href={
                  currentPage === 2
                    ? `/company/${company.slug}`
                    : `/company/${company.slug}?page=${currentPage - 1}`
                }
                className="px-4 py-2 rounded-lg bg-white border border-gray-300 text-navy hover:bg-gray-50"
              >
                &larr; Previous
              </Link>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-1.5 flex-wrap">
              {Array.from({ length: totalPages }, (_, i) => i + 1)
                .filter(
                  (p) =>
                    p === 1 || p === totalPages || Math.abs(p - currentPage) <= 1
                )
                .map((p) => (
                  <Link
                    key={p}
                    href={p === 1 ? `/company/${company.slug}` : `/company/${company.slug}?page=${p}`}
                    className={`px-3 py-1.5 rounded-lg border ${
                      p === currentPage
                        ? "bg-navy text-white border-navy"
                        : "bg-white text-gray-700 border-gray-300 hover:bg-gray-50"
                    }`}
                  >
                    {p}
                  </Link>
                ))}
            </div>

            {currentPage < totalPages ? (
              <Link
                href={`/company/${company.slug}?page=${currentPage + 1}`}
                className="px-4 py-2 rounded-lg bg-white border border-gray-300 text-navy hover:bg-gray-50"
              >
                Next &rarr;
              </Link>
            ) : (
              <span />
            )}
          </nav>
        )}
      </main>
    </div>
  );
}
