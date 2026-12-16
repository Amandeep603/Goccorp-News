import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getPublicArticleWhere } from "@/lib/visibility";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const currentSlug = searchParams.get("currentSlug")?.trim();
    const categoryId = searchParams.get("categoryId")?.trim();
    const excludeParam = searchParams.get("exclude") || "";

    const excludedSlugs = Array.from(
      new Set(
        [
          currentSlug,
          ...excludeParam
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
        ].filter(Boolean) as string[]
      )
    );

    // 1. Fetch reference article if currentSlug provided
    let referenceArticle: { publishedAt: Date | null; categoryId: string | null } | null = null;
    if (currentSlug) {
      referenceArticle = await prisma.article.findUnique({
        where: { slug: currentSlug },
        select: { publishedAt: true, categoryId: true },
      });
    }

    const effectiveCategoryId = categoryId || referenceArticle?.categoryId;
    const referenceDate = referenceArticle?.publishedAt || new Date();
    const publicWhere = getPublicArticleWhere();

    let nextArticle = null;

    // 2. Try fetching chronologically previous article in same category
    if (effectiveCategoryId) {
      nextArticle = await prisma.article.findFirst({
        where: {
          ...publicWhere,
          slug: { notIn: excludedSlugs },
          categoryId: effectiveCategoryId,
          publishedAt: {
            lt: referenceDate,
          },
        },
        include: {
          author: true,
          category: {
            include: { parent: true },
          },
          company: true,
          tags: true,
        },
        orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
      });

      // 3. Fallback: Any other unread article in the same category
      if (!nextArticle) {
        nextArticle = await prisma.article.findFirst({
          where: {
            ...publicWhere,
            slug: { notIn: excludedSlugs },
            categoryId: effectiveCategoryId,
          },
          include: {
            author: true,
            category: {
              include: { parent: true },
            },
            company: true,
            tags: true,
          },
          orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
        });
      }
    }

    // 4. Final Fallback: Next latest published article site-wide
    if (!nextArticle) {
      nextArticle = await prisma.article.findFirst({
        where: {
          ...publicWhere,
          slug: { notIn: excludedSlugs },
          publishedAt: {
            lt: referenceDate,
          },
        },
        include: {
          author: true,
          category: {
            include: { parent: true },
          },
          company: true,
          tags: true,
        },
        orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
      });

      // If still none, any unread published article site-wide
      if (!nextArticle) {
        nextArticle = await prisma.article.findFirst({
          where: {
            ...publicWhere,
            slug: { notIn: excludedSlugs },
          },
          include: {
            author: true,
            category: {
              include: { parent: true },
            },
            company: true,
            tags: true,
          },
          orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
        });
      }
    }

    if (!nextArticle) {
      return NextResponse.json({
        success: true,
        article: null,
        hasMore: false,
      });
    }

    // 5. Fetch related articles for the newly loaded article
    const relatedCategoryIds = nextArticle.categoryId
      ? [
          nextArticle.categoryId,
          ...(nextArticle.category?.parentId ? [nextArticle.category.parentId] : []),
        ]
      : [];

    const relatedArticles =
      relatedCategoryIds.length > 0
        ? await prisma.article.findMany({
            where: {
              ...publicWhere,
              id: { not: nextArticle.id },
              categoryId: { in: relatedCategoryIds },
            },
            include: { category: true, author: true, company: true },
            orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
            take: 3,
          })
        : [];

    return NextResponse.json({
      success: true,
      article: {
        ...nextArticle,
        relatedArticles,
      },
      hasMore: true,
    });
  } catch (error) {
    console.error("[API_GET_NEXT_ARTICLE_ERROR]", error);
    return NextResponse.json(
      { error: "Failed to fetch next article" },
      { status: 500 }
    );
  }
}
