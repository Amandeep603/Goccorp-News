import type { MetadataRoute } from "next";
import prisma from "@/lib/prisma";
import { getBaseUrl } from "@/lib/seo";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = getBaseUrl();

  // 1. Homepage & Core Pages
  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: `${baseUrl}`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 1.0,
    },
    {
      url: `${baseUrl}/top-stories`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/hindi-news`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.9,
    },
  ];

  // 2. Categories & Subcategories
  const categories = await prisma.category.findMany({
    include: {
      parent: true,
    },
  });

  const categoryRoutes: MetadataRoute.Sitemap = categories
    .filter((cat) => cat.slug !== "home" && cat.slug !== "hindi-news")
    .map((cat) => {
      const path = cat.parent ? `/${cat.parent.slug}/${cat.slug}` : `/${cat.slug}`;
      return {
        url: `${baseUrl}${path}`,
        lastModified: new Date(),
        changeFrequency: "daily",
        priority: cat.parent ? 0.75 : 0.85,
      };
    });

  // 3. Published Articles ONLY (excludes drafts)
  const articles = await prisma.article.findMany({
    where: {
      status: "published",
    },
    select: {
      slug: true,
      updatedAt: true,
      publishedAt: true,
      createdAt: true,
    },
    orderBy: {
      publishedAt: "desc",
    },
  });

  const articleRoutes: MetadataRoute.Sitemap = articles.map((article) => ({
    url: `${baseUrl}/article/${article.slug}`,
    lastModified: article.updatedAt || article.publishedAt || article.createdAt,
    changeFrequency: "daily",
    priority: 0.8,
  }));

  // 4. Authors (with valid slugs)
  const authors = await prisma.author.findMany({
    where: {
      slug: { not: null },
    },
    select: {
      slug: true,
    },
  });

  const authorRoutes: MetadataRoute.Sitemap = authors
    .filter((a) => a.slug && a.slug.trim() !== "")
    .map((author) => ({
      url: `${baseUrl}/author/${author.slug}`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.6,
    }));

  return [
    ...staticRoutes,
    ...categoryRoutes,
    ...articleRoutes,
    ...authorRoutes,
  ];
}
