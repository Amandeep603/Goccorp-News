import Link from "next/link";
import { Metadata } from "next";
import { permanentRedirect } from "next/navigation";
import prisma from "@/lib/prisma";
import { getPublicArticleWhere } from "@/lib/visibility";
import ArticleCard from "@/components/public/ArticleCard";
import {
  SITE_NAME,
  DEFAULT_OG_IMAGE,
  DEFAULT_OG_IMAGE_WIDTH,
  DEFAULT_OG_IMAGE_HEIGHT,
  getBaseUrl,
  getOrganizationNode,
  buildBreadcrumbList,
  serializeJsonLd,
} from "@/lib/seo";

export const revalidate = 300;

interface HindiNewsPageProps {
  searchParams: Promise<{ page?: string }>;
}

const ITEMS_PER_PAGE = 10;

export async function generateMetadata({
  searchParams,
}: HindiNewsPageProps): Promise<Metadata> {
  const { page } = await searchParams;
  const pageNum = Math.max(1, parseInt(page || "1", 10) || 1);

  const hindiCategory = await prisma.category.findFirst({
    where: {
      OR: [
        { slug: "hindi-news" },
        { name: "हिन्दी न्यूज़" },
        { name: "Hindi News" },
      ],
    },
    include: { children: { select: { id: true } } },
  });
  const categoryIds = hindiCategory
    ? [hindiCategory.id, ...hindiCategory.children.map((c) => c.id)]
    : [];
  const totalCount = await prisma.article.count({
    where: categoryIds.length > 0
      ? { ...getPublicArticleWhere(), categoryId: { in: categoryIds } }
      : { ...getPublicArticleWhere(), category: { slug: "hindi-news" } },
  });
  const totalPages = Math.max(1, Math.ceil(totalCount / ITEMS_PER_PAGE));
  const shouldNoIndex = totalCount === 0 || pageNum > totalPages;

  const title =
    pageNum > 1
      ? `हिन्दी न्यूज़ (Hindi News) — Page ${pageNum}`
      : "हिन्दी न्यूज़ (Hindi News)";
  const description =
    "सार्वजनिक क्षेत्र उपक्रम (PSUs), शासन, अर्थव्यवस्था एवं उद्योग जगत के नवीनतम प्रामाणिक समाचार एवं विशेष विश्लेषण हिन्दी में।";
  const canonicalUrl = pageNum > 1 ? `/hindi-news?page=${pageNum}` : "/hindi-news";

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
      locale: "hi_IN",
      images: [
        {
          url: DEFAULT_OG_IMAGE,
          width: DEFAULT_OG_IMAGE_WIDTH,
          height: DEFAULT_OG_IMAGE_HEIGHT,
          alt: `${title} | ${SITE_NAME}`,
        },
      ],
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} | ${SITE_NAME}`,
      description,
      images: [DEFAULT_OG_IMAGE],
    },
  };
}

export default async function HindiNewsPage({ searchParams }: HindiNewsPageProps) {
  const { page } = await searchParams;
  if (page === "1") {
    permanentRedirect("/hindi-news");
  }
  const currentPage = Math.max(1, parseInt(page || "1", 10) || 1);
  const skip = (currentPage - 1) * ITEMS_PER_PAGE;

  // 1. Locate the dedicated "Hindi News" category
  const hindiCategory = await prisma.category.findFirst({
    where: {
      OR: [
        { slug: "hindi-news" },
        { name: "हिन्दी न्यूज़" },
        { name: "Hindi News" },
      ],
    },
    include: {
      children: {
        select: { id: true, name: true, slug: true },
      },
    },
  });

  const categoryIds = hindiCategory
    ? [hindiCategory.id, ...hindiCategory.children.map((c) => c.id)]
    : [];

  const publicWhere = getPublicArticleWhere();

  // 2. Fetch only articles published in this category
  const whereCondition = categoryIds.length > 0
    ? {
        ...publicWhere,
        categoryId: { in: categoryIds },
      }
    : {
        ...publicWhere,
        category: {
          slug: "hindi-news",
        },
      };

  const [articles, totalCount] = await Promise.all([
    prisma.article.findMany({
      where: whereCondition,
      include: {
        category: true,
        company: true,
        author: true,
      },
      orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
      skip,
      take: ITEMS_PER_PAGE,
    }),
    prisma.article.count({ where: whereCondition }),
  ]);

  const totalPages = Math.ceil(totalCount / ITEMS_PER_PAGE) || 1;
  const baseUrl = getBaseUrl();
  const pageUrl = `${baseUrl}/hindi-news`;
  const hindiJsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      getOrganizationNode(baseUrl),
      {
        "@type": "CollectionPage",
        "@id": `${pageUrl}#webpage`,
        url: pageUrl,
        name: `हिन्दी न्यूज़ (Hindi News) | ${SITE_NAME}`,
        description:
          "सार्वजनिक क्षेत्र उपक्रम (PSUs), शासन, अर्थव्यवस्था एवं उद्योग जगत के नवीनतम प्रामाणिक समाचार एवं विशेष विश्लेषण हिन्दी में।",
        isPartOf: { "@id": `${baseUrl}/#website` },
        publisher: { "@id": `${baseUrl}/#organization` },
        inLanguage: "hi-IN",
      },
      buildBreadcrumbList(baseUrl, pageUrl, [
        { name: "Home", path: "/" },
        { name: "हिन्दी न्यूज़", path: "/hindi-news" },
      ]),
    ],
  };

  return (
    <div className="min-h-screen bg-background pb-16 font-sans">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(hindiJsonLd) }}
      />
      {/* Breadcrumb Strip */}
      <div className="bg-white border-b border-gray-200 shadow-2xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3">
          <nav
            className="flex items-center gap-2 text-xs text-gray-500 font-sans notranslate"
            translate="no"
            aria-label="Breadcrumb"
          >
            <Link href="/" className="hover:text-saffron transition-colors">
              होम (Home)
            </Link>
            <span>/</span>
            <span className="text-gray-900 font-semibold">हिन्दी न्यूज़</span>
          </nav>
        </div>
      </div>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">
        {/* Section Header */}
        <div className="border-b-2 border-navy pb-5 mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5 mb-2">
              <span className="w-2.5 h-7 bg-saffron rounded-xs inline-block"></span>
              <h1
                className="font-playfair text-3xl sm:text-4xl font-extrabold text-navy tracking-tight notranslate"
                translate="no"
              >
                हिन्दी न्यूज़
              </h1>
              <span className="px-2.5 py-0.5 text-2xs font-bold uppercase tracking-wider rounded-full bg-saffron/10 text-saffron border border-saffron/20 notranslate" translate="no">
                दैनिक समाचार
              </span>
            </div>
            <p
              className="text-sm text-gray-600 font-sans max-w-2xl notranslate"
              translate="no"
            >
              सार्वजनिक क्षेत्र उपक्रम (PSUs), बोर्डरूम निर्णय, सरकारी नीतियां एवं कॉर्पोरेट भारत के प्रामाणिक समाचार — सीधा हिन्दी में।
            </p>
          </div>

          <div
            className="text-xs text-gray-500 font-sans self-start sm:self-end notranslate"
            translate="no"
          >
            कुल समाचार: <span className="font-semibold text-gray-800">{totalCount}</span>
          </div>
        </div>

        {/* Subcategories strip if any */}
        {hindiCategory && hindiCategory.children.length > 0 && (
          <div className="flex items-center gap-2 mb-6 flex-wrap notranslate" translate="no">
            <span className="text-xs font-semibold text-gray-500 mr-1">उप-वर्ग:</span>
            {hindiCategory.children.map((sub) => (
              <Link
                key={sub.id}
                href={`/hindi-news/${sub.slug}`}
                className="px-3 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-700 hover:bg-navy hover:text-white transition-colors"
              >
                {sub.name}
              </Link>
            ))}
          </div>
        )}

        {/* Articles List */}
        {articles.length === 0 ? (
          <div className="bg-white border border-gray-200 rounded-xs p-12 text-center my-6 shadow-2xs">
            <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-gray-100 flex items-center justify-center text-gray-400">
              📰
            </div>
            <p className="text-gray-700 font-semibold text-base mb-1 notranslate" translate="no">
              इस अनुभाग में अभी कोई समाचार उपलब्ध नहीं है।
            </p>
            <p className="text-gray-500 text-xs max-w-md mx-auto">
              प्रशासक द्वारा &ldquo;हिन्दी न्यूज़&rdquo; श्रेणी के अंतर्गत प्रकाशित किए जाने वाले नए आलेख यहां दिखाई देंगे।
            </p>
          </div>
        ) : (
          <div className="bg-white rounded-xs border border-gray-200 p-5 sm:p-6 shadow-2xs">
            <div className="divide-y divide-gray-200 notranslate" translate="no">
              {articles.map((article) => (
                <ArticleCard key={article.id} article={article} />
              ))}
            </div>
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="mt-10 flex items-center justify-center gap-2 notranslate" translate="no">
            {currentPage > 1 && (
              <Link
                href={currentPage === 2 ? "/hindi-news" : `/hindi-news?page=${currentPage - 1}`}
                className="px-3.5 py-1.5 border border-gray-300 rounded text-xs font-semibold text-gray-700 hover:bg-gray-50 transition-colors"
              >
                &larr; पिछला पृष्ठ
              </Link>
            )}

            <span className="text-xs text-gray-600 px-3 font-medium">
              पृष्ठ {currentPage} का {totalPages}
            </span>

            {currentPage < totalPages && (
              <Link
                href={`/hindi-news?page=${currentPage + 1}`}
                className="px-3.5 py-1.5 border border-gray-300 rounded text-xs font-semibold text-gray-700 hover:bg-gray-50 transition-colors"
              >
                अगला पृष्ठ &rarr;
              </Link>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
