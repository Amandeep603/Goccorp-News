import { notFound } from "next/navigation";
import { Metadata } from "next";
import prisma from "@/lib/prisma";
import InfiniteArticleFeed from "@/components/public/InfiniteArticleFeed";
import { getBaseUrl } from "@/lib/seo";

export const revalidate = 60;

interface ArticlePageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: ArticlePageProps): Promise<Metadata> {
  const { slug } = await params;
  const isHi = false;

  const article = await prisma.article.findUnique({
    where: { slug },
    include: { category: true, author: true },
  });

  if (!article || article.status !== "published") {
    return {
      title: "Article Not Found | GovCorp News",
    };
  }

  const isHindiSection = article.category?.slug === "hindi-news";

  const displayTitle = isHindiSection
    ? (article.titleHi?.trim() || article.title)
    : (isHi && article.titleHi?.trim() ? article.titleHi : article.title);

  const displaySummary = isHindiSection
    ? (article.summaryHi?.trim() || article.summary || "")
    : (isHi && article.summaryHi?.trim() ? article.summaryHi : article.summary || "");

  const canonicalUrl = `/article/${article.slug}`;
  const ogImageUrl = article.imageUrl || "/logo.png";

  return {
    title: `${displayTitle} | GovCorp News`,
    description: displaySummary,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title: displayTitle,
      description: displaySummary,
      url: canonicalUrl,
      siteName: "GovCorp News",
      type: "article",
      publishedTime: article.publishedAt?.toISOString(),
      modifiedTime: article.updatedAt.toISOString(),
      authors: article.author ? [article.author.name] : undefined,
      section: article.category?.name,
      images: [
        {
          url: ogImageUrl,
          alt: displayTitle,
        },
      ],
      locale: isHindiSection || isHi ? "hi_IN" : "en_IN",
    },
    twitter: {
      card: "summary_large_image",
      title: displayTitle,
      description: displaySummary,
      images: [ogImageUrl],
    },
  };
}

export default async function ArticlePage({ params }: ArticlePageProps) {
  const { slug } = await params;
  const isHi = false;
  const lang = "en";

  // 1. Fetch real article from database by slug
  const article = await prisma.article.findUnique({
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

  // 2. If article does not exist or is a draft, return 404
  if (!article || article.status !== "published") {
    notFound();
  }

  const isHindiSection = article.category?.slug === "hindi-news";

  const displayTitle = isHindiSection
    ? (article.titleHi?.trim() || article.title)
    : (isHi && article.titleHi?.trim() ? article.titleHi : article.title);

  const displaySummary = isHindiSection
    ? (article.summaryHi?.trim() || article.summary || "")
    : (isHi && article.summaryHi?.trim() ? article.summaryHi : article.summary || "");

  // 3. Fetch 3 real related articles from the same category
  const relatedCategoryIds = article.categoryId
    ? [
        article.categoryId,
        ...(article.category?.parentId ? [article.category.parentId] : []),
      ]
    : [];

  const relatedArticles =
    relatedCategoryIds.length > 0
      ? await prisma.article.findMany({
          where: {
            status: "published",
            id: { not: article.id },
            categoryId: { in: relatedCategoryIds },
          },
          include: { category: true, author: true, company: true },
          orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
          take: 3,
        })
      : [];

  const baseUrl = getBaseUrl();
  const articleUrl = `${baseUrl}/article/${article.slug}`;
  const resolvedImageUrl = article.imageUrl
    ? (article.imageUrl.startsWith("http") ? article.imageUrl : `${baseUrl}${article.imageUrl}`)
    : `${baseUrl}/logo.png`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: displayTitle,
    description: displaySummary,
    image: [resolvedImageUrl],
    datePublished: (article.publishedAt || article.createdAt).toISOString(),
    dateModified: article.updatedAt.toISOString(),
    author: [
      {
        "@type": "Person",
        name: article.author?.name || "Editorial Team",
        ...(article.author?.slug ? { url: `${baseUrl}/author/${article.author.slug}` } : {}),
      },
    ],
    publisher: {
      "@type": "Organization",
      name: "GovCorp News",
      url: baseUrl,
      logo: {
        "@type": "ImageObject",
        url: `${baseUrl}/logo.png`,
      },
    },
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": articleUrl,
    },
    ...(article.category?.name ? { articleSection: article.category.name } : {}),
  };

  return (
    <div className="w-full bg-background min-h-screen pb-20 font-sans">
      {/* Schema.org NewsArticle JSON-LD */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      
      {/* Infinite Article Feed */}
      <InfiniteArticleFeed
        initialArticle={article as any}
        initialRelatedArticles={relatedArticles}
        lang={lang}
        baseUrl={baseUrl}
      />
    </div>
  );
}
