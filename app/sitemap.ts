import type { MetadataRoute } from "next";
import prisma from "@/lib/prisma";
import { getBaseUrl } from "@/lib/seo";
import { getPublicArticleWhere } from "@/lib/visibility";

export const revalidate = 3600;

const LEGAL_LAST_UPDATED = new Date("2026-11-25T00:00:00.000Z");
const POLICY_LAST_UPDATED = new Date("2026-12-16T00:00:00.000Z");

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = getBaseUrl();

  // Fetch published articles with category, author & company IDs to compute accurate lastModified values
  const [categories, articles, authors, companies] = await Promise.all([
    prisma.category.findMany({
      include: {
        parent: true,
      },
    }),
    prisma.article.findMany({
      where: getPublicArticleWhere(),
      select: {
        slug: true,
        canonicalUrl: true,
        categoryId: true,
        authorId: true,
        companyId: true,
        isTopStory: true,
        isFeatured: true,
        updatedAt: true,
        publishedAt: true,
        createdAt: true,
      },
      orderBy: {
        publishedAt: "desc",
      },
    }),
    prisma.author.findMany({
      where: {
        slug: { not: null },
      },
      select: {
        id: true,
        slug: true,
      },
    }),
    prisma.company.findMany({
      select: {
        id: true,
        slug: true,
      },
    }),
  ]);

  const getArticleDate = (a: {
    updatedAt: Date;
    publishedAt: Date | null;
    createdAt: Date;
  }) => a.updatedAt || a.publishedAt || a.createdAt;

  // Track latest article date globally, per category, per author, and per company
  let latestPublishedDate: Date | undefined;
  let latestTopStoryDate: Date | undefined;
  const latestByCategory = new Map<string, Date>();
  const latestByAuthor = new Map<string, Date>();
  const latestByCompany = new Map<string, Date>();

  for (const article of articles) {
    const dt = getArticleDate(article);
    if (!latestPublishedDate || dt > latestPublishedDate) {
      latestPublishedDate = dt;
    }
    if ((article.isTopStory || article.isFeatured) && (!latestTopStoryDate || dt > latestTopStoryDate)) {
      latestTopStoryDate = dt;
    }
    if (article.categoryId) {
      const prev = latestByCategory.get(article.categoryId);
      if (!prev || dt > prev) {
        latestByCategory.set(article.categoryId, dt);
      }
    }
    if (article.authorId) {
      const prev = latestByAuthor.get(article.authorId);
      if (!prev || dt > prev) {
        latestByAuthor.set(article.authorId, dt);
      }
    }
    if (article.companyId) {
      const prev = latestByCompany.get(article.companyId);
      if (!prev || dt > prev) {
        latestByCompany.set(article.companyId, dt);
      }
    }
  }

  // Child category map for parent categories
  const childrenByParentId = new Map<string, string[]>();
  for (const cat of categories) {
    if (cat.parentId) {
      const existing = childrenByParentId.get(cat.parentId) || [];
      existing.push(cat.id);
      childrenByParentId.set(cat.parentId, existing);
    }
  }

  const getCategoryLastModified = (catId: string): Date | undefined => {
    let latest = latestByCategory.get(catId);
    const childIds = childrenByParentId.get(catId) || [];
    for (const childId of childIds) {
      const childDate = latestByCategory.get(childId);
      if (childDate && (!latest || childDate > latest)) {
        latest = childDate;
      }
    }
    return latest;
  };

  const hindiCat = categories.find((c) => c.slug === "hindi-news");
  const hindiLastModified = hindiCat ? getCategoryLastModified(hindiCat.id) : undefined;

  // 1. Homepage, Core Editorial Feeds & Static Pages
  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: `${baseUrl}/`,
      ...(latestPublishedDate ? { lastModified: latestPublishedDate } : {}),
      changeFrequency: "hourly",
      priority: 1.0,
    },
    {
      url: `${baseUrl}/top-stories`,
      ...(latestTopStoryDate || latestPublishedDate
        ? { lastModified: latestTopStoryDate || latestPublishedDate }
        : {}),
      changeFrequency: "hourly",
      priority: 0.9,
    },
    ...(hindiLastModified
      ? [
          {
            url: `${baseUrl}/hindi-news`,
            lastModified: hindiLastModified,
            changeFrequency: "daily" as const,
            priority: 0.9,
          },
        ]
      : []),
    {
      url: `${baseUrl}/about-us`,
      lastModified: POLICY_LAST_UPDATED,
      changeFrequency: "monthly",
      priority: 0.6,
    },
    {
      url: `${baseUrl}/authors`,
      ...(latestPublishedDate ? { lastModified: latestPublishedDate } : {}),
      changeFrequency: "weekly",
      priority: 0.6,
    },
    {
      url: `${baseUrl}/contact-us`,
      lastModified: POLICY_LAST_UPDATED,
      changeFrequency: "monthly",
      priority: 0.6,
    },
    {
      url: `${baseUrl}/editorial-policy`,
      lastModified: POLICY_LAST_UPDATED,
      changeFrequency: "yearly",
      priority: 0.5,
    },
    {
      url: `${baseUrl}/corrections-policy`,
      lastModified: POLICY_LAST_UPDATED,
      changeFrequency: "yearly",
      priority: 0.5,
    },
    {
      url: `${baseUrl}/disclaimer`,
      lastModified: POLICY_LAST_UPDATED,
      changeFrequency: "yearly",
      priority: 0.4,
    },
    {
      url: `${baseUrl}/advertising-disclosure`,
      lastModified: POLICY_LAST_UPDATED,
      changeFrequency: "yearly",
      priority: 0.4,
    },
    {
      url: `${baseUrl}/privacy-policy`,
      lastModified: POLICY_LAST_UPDATED,
      changeFrequency: "yearly",
      priority: 0.4,
    },
    {
      url: `${baseUrl}/terms-of-use`,
      lastModified: LEGAL_LAST_UPDATED,
      changeFrequency: "yearly",
      priority: 0.4,
    },
  ];

  // 2. Valid Public Categories & Subcategories (exclude stub/empty categories)
  const categoryRoutes: MetadataRoute.Sitemap = categories
    .filter(
      (cat) =>
        cat.slug !== "home" &&
        cat.slug !== "hindi-news" &&
        cat.slug !== "more" &&
        Boolean(getCategoryLastModified(cat.id))
    )
    .map((cat) => {
      const path = cat.parent ? `/${cat.parent.slug}/${cat.slug}` : `/${cat.slug}`;
      const catLastMod = getCategoryLastModified(cat.id);
      return {
        url: `${baseUrl}${path}`,
        ...(catLastMod ? { lastModified: catLastMod } : {}),
        changeFrequency: "daily",
        priority: cat.parent ? 0.75 : 0.85,
      };
    });

  // 3. Published canonical Articles ONLY (excludes drafts, scheduled, and external-canonical syndication)
  const articleRoutes: MetadataRoute.Sitemap = articles
    .filter(
      (article) =>
        !article.canonicalUrl ||
        article.canonicalUrl.startsWith(baseUrl) ||
        article.canonicalUrl.startsWith("/")
    )
    .map((article) => ({
      url: `${baseUrl}/article/${article.slug}`,
      lastModified: getArticleDate(article),
      changeFrequency: "weekly",
      priority: 0.8,
    }));

  // 4. Authors (with valid slugs and at least 1 published article)
  const authorRoutes: MetadataRoute.Sitemap = authors
    .filter((a) => a.slug && a.slug.trim() !== "" && latestByAuthor.has(a.id))
    .map((author) => {
      const authorLastMod = latestByAuthor.get(author.id);
      return {
        url: `${baseUrl}/author/${author.slug}`,
        ...(authorLastMod ? { lastModified: authorLastMod } : {}),
        changeFrequency: "weekly",
        priority: 0.6,
      };
    });

  // 5. Company Profile Pages (only companies with at least 1 published article)
  const companyRoutes: MetadataRoute.Sitemap = companies
    .filter((c) => c.slug && c.slug.trim() !== "" && latestByCompany.has(c.id))
    .map((company) => {
      const companyLastMod = latestByCompany.get(company.id);
      return {
        url: `${baseUrl}/company/${company.slug}`,
        ...(companyLastMod ? { lastModified: companyLastMod } : {}),
        changeFrequency: "weekly",
        priority: 0.65,
      };
    });

  return [
    ...staticRoutes,
    ...categoryRoutes,
    ...articleRoutes,
    ...authorRoutes,
    ...companyRoutes,
  ];
}
