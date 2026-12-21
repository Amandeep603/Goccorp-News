import Image from "next/image";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { Metadata } from "next";
import prisma from "@/lib/prisma";
import { getPublicArticleWhere } from "@/lib/visibility";
import ArticleCard from "@/components/public/ArticleCard";
import {
  getBaseUrl,
  getAbsoluteUrl,
  SITE_NAME,
  DEFAULT_OG_IMAGE,
  getOrganizationNode,
  buildBreadcrumbList,
  serializeJsonLd,
} from "@/lib/seo";

export const revalidate = 300;

interface AuthorPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string }>;
}

const ITEMS_PER_PAGE = 8;

function getAuthorRoleDetails(name: string, slug?: string | null) {
  const normalized = (slug || name).toLowerCase().trim();
  if (
    normalized === "pti" ||
    normalized.includes("wire") ||
    normalized.includes("agency") ||
    normalized.includes("pib")
  ) {
    return {
      label: "News Agency / Wire Source",
      isOrganization: true,
    };
  }
  if (normalized.includes("desk") || normalized.includes("staff")) {
    return {
      label: "Editorial Desk",
      isOrganization: true,
    };
  }
  return {
    label: "Contributor",
    isOrganization: false,
  };
}

export async function generateMetadata({
  params,
  searchParams,
}: AuthorPageProps): Promise<Metadata> {
  const { slug: rawSlug } = await params;
  const { page: rawPage } = await searchParams;
  const slug = decodeURIComponent(rawSlug).toLowerCase().trim();
  const pageNum = Math.max(1, parseInt(rawPage || "1", 10) || 1);

  const author = await prisma.author.findUnique({
    where: { slug },
  });

  if (!author) {
    notFound();
  }

  if (rawPage === "1") {
    permanentRedirect(`/author/${author.slug || slug}`);
  }

  const totalArticles = await prisma.article.count({
    where: {
      ...getPublicArticleWhere(),
      authorId: author.id,
    },
  });
  const totalPages = Math.max(1, Math.ceil(totalArticles / ITEMS_PER_PAGE));
  const shouldNoIndex = totalArticles === 0 || pageNum > totalPages;

  const baseTitle = `${author.name} — Articles`;
  const title = pageNum > 1 ? `${baseTitle} (Page ${pageNum})` : baseTitle;
  const fallbackDesc = `Read all reporting, analysis, and articles by ${author.name} on GovCorp News.`;
  const description =
    author.bio && author.bio.trim().length >= 50
      ? author.bio.trim()
      : author.bio?.trim()
        ? `${author.bio.trim()} — ${fallbackDesc}`
        : fallbackDesc;
  const baseCanonical = `/author/${author.slug || slug}`;
  const canonicalUrl = pageNum > 1 ? `${baseCanonical}?page=${pageNum}` : baseCanonical;
  const ogImageUrl = author.imageUrl || DEFAULT_OG_IMAGE;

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
      type: "profile",
      images: [
        {
          url: ogImageUrl,
          alt: `${author.name} | ${SITE_NAME}`,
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

export default async function AuthorProfilePage({
  params,
  searchParams,
}: AuthorPageProps) {
  const { slug: rawSlug } = await params;
  const { page: rawPage } = await searchParams;
  const lang = "en";

  const slug = decodeURIComponent(rawSlug).toLowerCase().trim();

  // 1. Fetch Author
  const author = await prisma.author.findUnique({
    where: { slug },
  });

  if (!author) {
    notFound();
  }

  if (rawPage === "1") {
    permanentRedirect(`/author/${author.slug || slug}`);
  }

  // 2. Count published articles
  const whereClause = {
    ...getPublicArticleWhere(),
    authorId: author.id,
  };

  const totalArticles = await prisma.article.count({
    where: whereClause,
  });

  const totalPages = Math.max(1, Math.ceil(totalArticles / ITEMS_PER_PAGE));
  const currentPage = Math.max(
    1,
    Math.min(totalPages, parseInt(rawPage || "1", 10) || 1)
  );
  const skip = (currentPage - 1) * ITEMS_PER_PAGE;

  // 3. Fetch paginated articles
  const articles = await prisma.article.findMany({
    where: whereClause,
    include: {
      category: true,
      company: true,
      author: true,
    },
    orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
    take: ITEMS_PER_PAGE,
    skip,
  });

  const initials = author.name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const baseUrl = getBaseUrl();
  const authorUrl = `${baseUrl}/author/${author.slug || slug}`;
  const roleDetails = getAuthorRoleDetails(author.name, author.slug || slug);
  const authorJsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      getOrganizationNode(baseUrl),
      {
        "@type": "ProfilePage",
        "@id": `${authorUrl}#webpage`,
        url: authorUrl,
        name: `${author.name} — Articles | ${SITE_NAME}`,
        isPartOf: { "@id": `${baseUrl}/#website` },
        mainEntity: {
          "@type": roleDetails.isOrganization ? "Organization" : "Person",
          "@id": `${authorUrl}#entity`,
          name: author.name,
          url: authorUrl,
          ...(author.bio ? { description: author.bio } : {}),
          ...(author.imageUrl ? { image: getAbsoluteUrl(author.imageUrl) } : {}),
          ...(!roleDetails.isOrganization
            ? { worksFor: { "@id": `${baseUrl}/#organization` } }
            : {}),
        },
      },
      buildBreadcrumbList(baseUrl, authorUrl, [
        { name: "Home", path: "/" },
        { name: "Authors & Editorial Desk", path: "/authors" },
        { name: author.name, path: `/author/${author.slug || slug}` },
      ]),
    ],
  };

  return (
    <div className="w-full bg-background min-h-screen pb-20 font-sans">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(authorJsonLd) }}
      />
      {/* Top Header / Profile Banner */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
          {/* Breadcrumbs */}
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
                <Link href="/authors" className="hover:text-navy hover:underline transition-colors">
                  Authors
                </Link>
              </li>
              <li>
                <span className="text-gray-300">/</span>
              </li>
              <li className="font-medium text-gray-800">{author.name}</li>
            </ol>
          </nav>

          {/* Author Card */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6 sm:gap-8">
            {/* Avatar / Photo */}
            <div className="shrink-0">
              {author.imageUrl && author.imageUrl.trim() !== "" ? (
                <div className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-full overflow-hidden border-2 border-navy/20 shadow-sm">
                  <Image
                    src={author.imageUrl}
                    alt={author.name}
                    fill
                    className="object-cover"
                    sizes="112px"
                    unoptimized={author.imageUrl.startsWith("data:")}
                  />
                </div>
              ) : (
                <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-navy/10 text-navy font-playfair font-bold flex items-center justify-center text-2xl sm:text-3xl border-2 border-navy/20 shadow-sm">
                  {initials}
                </div>
              )}
            </div>

            {/* Author Info */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-3 flex-wrap mb-2">
                <span className="inline-block px-2.5 py-0.5 text-xs font-bold uppercase tracking-wider rounded-full bg-navy/10 text-navy border border-navy/20">
                  {roleDetails.label}
                </span>
                <span className="text-xs text-gray-500 font-medium">
                  {totalArticles} {totalArticles === 1 ? "Published Article" : "Published Articles"}
                </span>
              </div>

              <h1 className="font-playfair text-3xl sm:text-4xl font-extrabold text-navy tracking-tight mb-2">
                {author.name}
              </h1>

              {author.bio && (
                <p className="text-gray-600 text-sm sm:text-base leading-relaxed max-w-2xl">
                  {author.bio}
                </p>
              )}

              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold text-navy/80">
                <Link href="/editorial-policy" className="hover:text-saffron underline decoration-saffron/50 underline-offset-2">
                  Editorial Policy
                </Link>
                <Link href="/corrections-policy" className="hover:text-saffron underline decoration-saffron/50 underline-offset-2">
                  Corrections Policy
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Articles Content */}
      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 mt-8">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <span className="w-2.5 h-6 bg-saffron rounded-xs"></span>
            <h2 className="font-playfair text-2xl sm:text-3xl font-bold text-navy tracking-tight">
              Articles by {author.name}
            </h2>
          </div>
          <span className="text-xs text-gray-500 font-medium">
            Page {currentPage} of {totalPages}
          </span>
        </div>

        {articles.length > 0 ? (
          <>
            <div className="bg-white border border-gray-200 rounded-lg px-4 sm:px-6 py-2 shadow-xs">
              {articles.map((art) => (
                <ArticleCard key={art.id} article={art} lang={lang} />
              ))}
            </div>

            {/* Pagination Controls */}
            {totalPages > 1 && (
              <nav aria-label="Pagination" className="mt-8 flex items-center justify-between gap-4">
                {/* Previous Button */}
                <div>
                  {currentPage > 1 ? (
                    <Link
                      href={
                        currentPage === 2
                          ? `/author/${author.slug}`
                          : `/author/${author.slug}?page=${currentPage - 1}`
                      }
                      className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-md text-navy bg-white border border-gray-300 hover:bg-gray-50 hover:border-navy transition-colors shadow-2xs"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7" />
                      </svg>
                      <span>Previous</span>
                    </Link>
                  ) : (
                    <span className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-md text-gray-300 bg-gray-50 border border-gray-200 cursor-not-allowed">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7" />
                      </svg>
                      <span>Previous</span>
                    </span>
                  )}
                </div>

                {/* Page Number Buttons */}
                <div className="flex items-center gap-1.5">
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => {
                    const isActive = pageNum === currentPage;
                    return isActive ? (
                      <span
                        key={pageNum}
                        aria-current="page"
                        className="w-9 h-9 flex items-center justify-center text-sm font-bold rounded-md bg-navy text-white shadow-xs"
                      >
                        {pageNum}
                      </span>
                    ) : (
                      <Link
                        key={pageNum}
                        href={
                          pageNum === 1
                            ? `/author/${author.slug}`
                            : `/author/${author.slug}?page=${pageNum}`
                        }
                        className="w-9 h-9 flex items-center justify-center text-sm font-medium rounded-md text-gray-700 bg-white border border-gray-200 hover:bg-gray-50 hover:border-navy hover:text-navy transition-colors"
                      >
                        {pageNum}
                      </Link>
                    );
                  })}
                </div>

                {/* Next Button */}
                <div>
                  {currentPage < totalPages ? (
                    <Link
                      href={`/author/${author.slug}?page=${currentPage + 1}`}
                      className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-md text-navy bg-white border border-gray-300 hover:bg-gray-50 hover:border-navy transition-colors shadow-2xs"
                    >
                      <span>Next</span>
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" />
                      </svg>
                    </Link>
                  ) : (
                    <span className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-md text-gray-300 bg-gray-50 border border-gray-200 cursor-not-allowed">
                      <span>Next</span>
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" />
                      </svg>
                    </span>
                  )}
                </div>
              </nav>
            )}
          </>
        ) : (
          <div className="bg-white rounded-xl border border-gray-200 p-12 text-center my-8 shadow-xs">
            <h3 className="font-playfair text-xl font-bold text-navy mb-2">
              No published articles yet
            </h3>
            <p className="text-sm text-gray-500 max-w-md mx-auto mb-6">
              Articles written by {author.name} will appear here once published.
            </p>
            <Link
              href="/"
              className="inline-flex items-center justify-center px-5 py-2.5 rounded-lg bg-navy text-white text-sm font-semibold hover:bg-navy/90 transition-colors shadow-xs"
            >
              Return to Homepage
            </Link>
          </div>
        )}
      </main>
    </div>
  );
}
