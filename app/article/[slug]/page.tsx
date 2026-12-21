import { cache } from "react";
import { notFound, permanentRedirect } from "next/navigation";
import { Metadata } from "next";
import prisma from "@/lib/prisma";
import { getPublicArticleWhere, isArticlePubliclyVisible } from "@/lib/visibility";
import InfiniteArticleFeed from "@/components/public/InfiniteArticleFeed";
import {
  getBaseUrl,
  getAbsoluteUrl,
  SITE_NAME,
  DEFAULT_OG_IMAGE,
  DEFAULT_OG_IMAGE_WIDTH,
  DEFAULT_OG_IMAGE_HEIGHT,
  getOrganizationNode,
  buildBreadcrumbList,
  getNewsArticleImageVariants,
  serializeJsonLd,
  validateCanonicalOverride,
} from "@/lib/seo";

export const revalidate = 300;
export const dynamicParams = true;

export async function generateStaticParams() {
  try {
    const articles = await prisma.article.findMany({
      where: getPublicArticleWhere(),
      select: { slug: true },
      orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
      take: 50,
    });
    return articles.map((article) => ({ slug: article.slug }));
  } catch {
    return [];
  }
}

interface ArticlePageProps {
  params: Promise<{ slug: string }>;
}

const getArticleBySlugForPage = cache(async (slug: string) => {
  return prisma.article.findUnique({
    where: { slug },
    include: {
      author: true,
      category: {
        include: { parent: true, children: true },
      },
      company: true,
      tags: true,
    },
  });
});

export async function generateMetadata({
  params,
}: ArticlePageProps): Promise<Metadata> {
  const { slug } = await params;
  const isHi = false;

  const article = await getArticleBySlugForPage(slug);

  if (!article || !isArticlePubliclyVisible(article)) {
    return {
      title: "Page Not Found",
      robots: { index: false, follow: false },
    };
  }

  const isHindiSection = article.category?.slug === "hindi-news";

  const displayTitle = isHindiSection
    ? (article.titleHi?.trim() || article.title)
    : (isHi && article.titleHi?.trim() ? article.titleHi : article.title);

  const rawDescription = isHindiSection
    ? (article.summaryHi?.trim() || article.summary || "")
    : (isHi && article.summaryHi?.trim() ? article.summaryHi : article.summary || "");

  const plainContentFallback = (isHindiSection ? article.contentHi || article.content : article.content)
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 160);

  const displaySummary = rawDescription || plainContentFallback;
  const effectiveTitle = article.seoTitle?.trim() || displayTitle;
  const effectiveDescription = article.seoDescription?.trim() || displaySummary;
  const effectiveOgTitle = article.ogTitle?.trim() || effectiveTitle;
  const effectiveOgDescription = article.ogDescription?.trim() || effectiveDescription;

  const selfCanonical = `/article/${article.slug}`;
  const canonicalOverrideCheck = validateCanonicalOverride(article.canonicalUrl);
  const canonicalUrl =
    article.canonicalUrl?.trim() && canonicalOverrideCheck.valid && canonicalOverrideCheck.url
      ? canonicalOverrideCheck.url
      : selfCanonical;

  const rawOgImg = article.ogImageUrl?.trim() || article.imageUrl?.trim();
  const ogImageUrl = rawOgImg
    ? getAbsoluteUrl(rawOgImg)
    : getAbsoluteUrl(DEFAULT_OG_IMAGE);
  const ogImageAlt = article.imageAlt?.trim() || displayTitle;

  return {
    title: effectiveTitle,
    description: effectiveDescription,
    alternates: {
      canonical: canonicalUrl,
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-image-preview": "large",
        "max-snippet": -1,
      },
    },
    openGraph: {
      title: `${effectiveOgTitle} | ${SITE_NAME}`,
      description: effectiveOgDescription,
      url: canonicalUrl,
      siteName: SITE_NAME,
      type: "article",
      publishedTime: (article.publishedAt || article.createdAt).toISOString(),
      modifiedTime: article.updatedAt.toISOString(),
      authors: article.author ? [article.author.name] : [SITE_NAME],
      section: article.category?.name,
      images: [
        {
          url: ogImageUrl,
          width: rawOgImg ? 1200 : DEFAULT_OG_IMAGE_WIDTH,
          height: rawOgImg ? 675 : DEFAULT_OG_IMAGE_HEIGHT,
          alt: ogImageAlt,
        },
      ],
      locale: isHindiSection || isHi ? "hi_IN" : "en_IN",
    },
    twitter: {
      card: "summary_large_image",
      title: effectiveOgTitle,
      description: effectiveOgDescription,
      images: [ogImageUrl],
    },
  };
}

export default async function ArticlePage({ params }: ArticlePageProps) {
  const { slug } = await params;
  const isHi = false;
  const lang = "en";

  // 1. Fetch cached article from database by slug
  const article = await getArticleBySlugForPage(slug);

  // 2. Handle intentional slug redirects or return 404 if missing/unpublished
  if (!article) {
    const slugRedirect = await prisma.articleSlugRedirect.findUnique({
      where: { oldSlug: slug },
    });
    if (slugRedirect) {
      const target = await prisma.article.findUnique({
        where: { id: slugRedirect.articleId },
        select: { slug: true, status: true, publishedAt: true },
      });
      if (target && isArticlePubliclyVisible(target)) {
        permanentRedirect(`/article/${target.slug}`);
      }
    }
    notFound();
  }

  if (!isArticlePubliclyVisible(article)) {
    notFound();
  }

  const isHindiSection = article.category?.slug === "hindi-news";

  const displayTitle = isHindiSection
    ? (article.titleHi?.trim() || article.title)
    : (isHi && article.titleHi?.trim() ? article.titleHi : article.title);

  const rawDescription = isHindiSection
    ? (article.summaryHi?.trim() || article.summary || "")
    : (isHi && article.summaryHi?.trim() ? article.summaryHi : article.summary || "");

  const plainContentFallback = (isHindiSection ? article.contentHi || article.content : article.content)
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 160);

  const displaySummary = rawDescription || plainContentFallback;

  // 3. Fetch up to 4 real related articles (same category first, then shared tags/company)
  const relatedCategoryIds = article.categoryId
    ? [
        article.categoryId,
        ...(article.category?.parentId ? [article.category.parentId] : []),
      ]
    : [];

  const sameCategoryRelated =
    relatedCategoryIds.length > 0
      ? await prisma.article.findMany({
          where: {
            ...getPublicArticleWhere(),
            id: { not: article.id },
            categoryId: { in: relatedCategoryIds },
          },
          include: { category: true, author: true, company: true },
          orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
          take: 4,
        })
      : [];

  const relatedArticles = [...sameCategoryRelated];
  if (
    relatedArticles.length < 4 &&
    (article.tagIds.length > 0 || Boolean(article.companyId))
  ) {
    const excludeIds = [article.id, ...relatedArticles.map((item) => item.id)];
    const tagOrCompanyFilters = [
      ...(article.tagIds.length > 0
        ? [{ tagIds: { hasSome: article.tagIds } }]
        : []),
      ...(article.companyId ? [{ companyId: article.companyId }] : []),
    ];
    const fallbackRelated = await prisma.article.findMany({
      where: {
        ...getPublicArticleWhere(),
        id: { notIn: excludeIds },
        OR: tagOrCompanyFilters,
      },
      include: { category: true, author: true, company: true },
      orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
      take: 4 - relatedArticles.length,
    });
    relatedArticles.push(...fallbackRelated);
  }

  const baseUrl = getBaseUrl();
  const articleUrl = `${baseUrl}/article/${article.slug}`;
  const rawImg = article.ogImageUrl?.trim() || article.imageUrl?.trim();
  const resolvedImageUrl = rawImg
    ? getAbsoluteUrl(rawImg)
    : getAbsoluteUrl(DEFAULT_OG_IMAGE);
  const imageVariants = getNewsArticleImageVariants(resolvedImageUrl);
  const schemaHeadline = article.seoTitle?.trim() || displayTitle;
  const schemaDescription = article.seoDescription?.trim() || displaySummary;

  const breadcrumbEntries = [{ name: "Home", path: "/" }];
  if (article.category?.parent) {
    breadcrumbEntries.push({
      name: article.category.parent.name,
      path: `/${article.category.parent.slug}`,
    });
    breadcrumbEntries.push({
      name: article.category.name,
      path: `/${article.category.parent.slug}/${article.category.slug}`,
    });
  } else if (article.category) {
    breadcrumbEntries.push({
      name: article.category.name,
      path: `/${article.category.slug}`,
    });
  }
  breadcrumbEntries.push({
    name: displayTitle,
    path: `/article/${article.slug}`,
  });

  const isWireOrDeskAuthor = Boolean(
    article.author &&
      ((article.author.slug || article.author.name).toLowerCase().trim() === "pti" ||
        /wire|agency|pib|desk|staff/i.test(article.author.slug || article.author.name))
  );

  const authorSchema = article.author
    ? [
      {
        "@type": isWireOrDeskAuthor ? "Organization" : "Person",
        name: article.author.name,
        ...(article.author.slug
          ? { url: `${baseUrl}/author/${article.author.slug}` }
          : {}),
        ...(!isWireOrDeskAuthor && article.author.imageUrl?.trim()
          ? { image: getAbsoluteUrl(article.author.imageUrl.trim()) }
          : {}),
      },
    ]
    : [
      {
        "@type": "Organization",
        name: `${SITE_NAME} Editorial Desk`,
        url: `${baseUrl}/authors#editorial-desk`,
      },
    ];

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      getOrganizationNode(baseUrl),
      {
        "@type": "NewsArticle",
        "@id": `${articleUrl}#article`,
        url: articleUrl,
        mainEntityOfPage: {
          "@type": "WebPage",
          "@id": articleUrl,
          isPartOf: { "@id": `${baseUrl}/#website` },
        },
        headline: schemaHeadline,
        description: schemaDescription,
        image: imageVariants,
        datePublished: (article.publishedAt || article.createdAt).toISOString(),
        dateModified: article.updatedAt.toISOString(),
        author: authorSchema,
        publisher: {
          "@id": `${baseUrl}/#organization`,
        },
        ...(article.company
          ? {
              about: {
                "@type": "Organization",
                name: article.company.name,
                url: `${baseUrl}/company/${article.company.slug}`,
              },
            }
          : {}),
        ...(article.category?.name ? { articleSection: article.category.name } : {}),
        inLanguage: isHindiSection ? "hi-IN" : "en-IN",
        isAccessibleForFree: true,
      },
      buildBreadcrumbList(baseUrl, articleUrl, breadcrumbEntries),
    ],
  };

  return (
    <div className="w-full bg-background min-h-screen pb-20 font-sans">
      {/* Schema.org NewsArticle & BreadcrumbList JSON-LD */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />

      {/* Infinite Article Feed */}
      <InfiniteArticleFeed
        initialArticle={article}
        initialRelatedArticles={relatedArticles}
        lang={lang}
        baseUrl={baseUrl}
      />
    </div>
  );
}
