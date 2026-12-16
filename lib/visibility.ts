import type { Prisma } from "@prisma/client";

/**
 * Centralized public visibility rule for all public pages, feeds, search,
 * related stories, sitemaps, and public APIs.
 *
 * - Draft and scheduled articles are never publicly visible.
 * - Published articles with a future publishedAt timestamp are blocked.
 * - Published legacy records without publishedAt remain visible.
 */
export function getPublicArticleWhere(now: Date = new Date()): Prisma.ArticleWhereInput {
  return {
    status: "published",
    OR: [
      { publishedAt: { lte: now } },
      { publishedAt: null },
      { publishedAt: { isSet: false } },
    ],
  };
}

export function isArticlePubliclyVisible(
  article: { status: string; publishedAt?: Date | null } | null | undefined,
  now: Date = new Date()
): boolean {
  if (!article || article.status !== "published") {
    return false;
  }
  if (article.publishedAt && article.publishedAt.getTime() > now.getTime()) {
    return false;
  }
  return true;
}
