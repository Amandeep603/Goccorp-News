import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { articleSchema, sanitizeArticleContent, generateSlug } from "@/lib/validations/article";
import { validateAdminSession } from "@/lib/auth";
import {
  clearPublishedFeaturedConflicts,
  revalidatePublicArticlePaths,
} from "@/lib/publisher";
import {
  resolveScheduleUtcFromInput,
  validateScheduledPublishAt,
} from "@/lib/scheduling";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(req: Request, { params }: RouteParams) {
  try {
    const { authorized, errorResponse } = await validateAdminSession();
    if (!authorized) return errorResponse!;

    const { id } = await params;
    const article = await prisma.article.findUnique({
      where: { id },
      include: {
        category: true,
        company: true,
        author: true,
        tags: true,
      },
    });

    if (!article) {
      return NextResponse.json({ error: "Article not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, article });
  } catch (error) {
    console.error("[API_GET_ARTICLE_ID_ERROR]", error);
    return NextResponse.json(
      { error: "Something went wrong while loading the article." },
      { status: 500 }
    );
  }
}

export async function PUT(req: Request, { params }: RouteParams) {
  try {
    const { authorized, errorResponse, session } = await validateAdminSession();
    if (!authorized) return errorResponse!;

    const { id } = await params;
    const existingArticle = await prisma.article.findUnique({
      where: { id },
      include: {
        category: { include: { parent: true } },
        author: { select: { slug: true } },
      },
    });

    if (!existingArticle) {
      return NextResponse.json({ error: "Article not found" }, { status: 404 });
    }

    const body = await req.json();
    const validationResult = articleSchema.safeParse(body);

    if (!validationResult.success) {
      return NextResponse.json(
        {
          error: "Validation failed",
          details: validationResult.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const data = validationResult.data;

    // Check slug uniqueness across other articles
    if (data.slug !== existingArticle.slug) {
      const slugConflict = await prisma.article.findUnique({
        where: { slug: data.slug },
      });
      if (slugConflict && slugConflict.id !== id) {
        return NextResponse.json(
          { error: "An article with this URL slug already exists. Please choose another slug." },
          { status: 409 }
        );
      }
    }

    // Sanitize rich text HTML
    const sanitizedHtml = sanitizeArticleContent(data.content);
    const sanitizedHtmlHi = data.contentHi ? sanitizeArticleContent(data.contentHi) : null;

    // Resolve Tags
    const tagIds: string[] = [];
    if (data.tags && data.tags.length > 0) {
      for (const rawTag of data.tags) {
        const trimmed = rawTag.trim();
        if (!trimmed) continue;
        const tagSlug = generateSlug(trimmed);
        if (!tagSlug) continue;

        const tagRecord = await prisma.tag.upsert({
          where: { slug: tagSlug },
          update: { name: trimmed },
          create: {
            name: trimmed,
            slug: tagSlug,
            articleIds: [],
          },
        });
        tagIds.push(tagRecord.id);
      }
    }

    const isNowPublished = data.status === "published";
    const isNowScheduled = data.status === "scheduled";
    const wasPublished = existingArticle.status === "published";

    let scheduledPublishAt: Date | null = null;
    let scheduledAt: Date | null = existingArticle.scheduledAt || null;
    let scheduledById: string | null = existingArticle.scheduledById || null;
    let scheduledByEmail: string | null = existingArticle.scheduledByEmail || null;

    if (isNowScheduled) {
      const resolved = resolveScheduleUtcFromInput({
        scheduledPublishAt: data.scheduledPublishAt,
        scheduledDateIst: data.scheduledDateIst,
        scheduledTimeIst: data.scheduledTimeIst,
      });
      const validation = validateScheduledPublishAt(resolved.date);
      if (!validation.valid) {
        return NextResponse.json(
          {
            error: resolved.error || validation.error,
            details: { scheduledPublishAt: [resolved.error || validation.error] },
          },
          { status: 400 }
        );
      }
      scheduledPublishAt = validation.date;
      scheduledAt = new Date();
      const rawUserId = (session?.user as { id?: string } | undefined)?.id;
      scheduledById =
        rawUserId && /^[a-fA-F0-9]{24}$/.test(rawUserId) ? rawUserId : null;
      scheduledByEmail = session?.user?.email || null;
    } else if (data.status === "draft") {
      scheduledPublishAt = null;
      scheduledAt = null;
    }

    const publishedAt = isNowPublished
      ? wasPublished && existingArticle.publishedAt
        ? existingArticle.publishedAt
        : new Date()
      : null;

    // Clear other live featured articles ONLY if this article is published immediately
    if (isNowPublished && data.isFeatured) {
      await clearPublishedFeaturedConflicts(prisma, id);
    }

    const updatedArticle = await prisma.article.update({
      where: { id },
      data: {
        title: data.title,
        titleHi: data.titleHi || null,
        slug: data.slug,
        summary: data.summary,
        summaryHi: data.summaryHi || null,
        content: sanitizedHtml,
        contentHi: sanitizedHtmlHi,
        imageUrl: data.imageUrl?.trim() || null,
        seoTitle: data.seoTitle?.trim() || null,
        seoDescription: data.seoDescription?.trim() || null,
        focusKeyword: data.focusKeyword?.trim() || null,
        canonicalUrl: data.canonicalUrl?.trim() || null,
        ogTitle: data.ogTitle?.trim() || null,
        ogDescription: data.ogDescription?.trim() || null,
        ogImageUrl: data.ogImageUrl?.trim() || null,
        imageAlt: data.imageAlt?.trim() || null,
        sourceAttribution: data.sourceAttribution?.trim() || null,
        imageCredit: data.imageCredit?.trim() || null,
        isSponsored: data.isSponsored ?? false,
        sponsorName: data.isSponsored ? (data.sponsorName?.trim() || null) : null,
        sponsorDisclosure: data.isSponsored ? (data.sponsorDisclosure?.trim() || null) : null,
        status: data.status,
        publishedAt: publishedAt,
        scheduledPublishAt,
        scheduledAt,
        scheduledById,
        scheduledByEmail,
        publishLockUntil: null,
        publishError: null,
        isFeatured: data.isFeatured ?? false,
        isTopStory: data.isTopStory ?? false,
        topStoryOrder: data.topStoryOrder ?? 0,
        categoryId: data.categoryId || null,
        companyId: data.companyId || null,
        authorId: data.authorId || null,
        tagIds: tagIds,
      },
      include: {
        category: { include: { parent: true } },
        company: { select: { slug: true } },
        author: { select: { slug: true } },
      },
    });

    // Record permanent redirect mapping when an article's slug is intentionally changed
    if (data.slug !== existingArticle.slug) {
      await prisma.articleSlugRedirect.deleteMany({
        where: { oldSlug: data.slug },
      });
      await prisma.articleSlugRedirect.upsert({
        where: { oldSlug: existingArticle.slug },
        update: { articleId: id },
        create: { oldSlug: existingArticle.slug, articleId: id },
      });
    }

    if (wasPublished || isNowPublished) {
      revalidatePublicArticlePaths([
        {
          slug: existingArticle.slug,
          categorySlug: existingArticle.category?.slug,
          parentCategorySlug: existingArticle.category?.parent?.slug,
          authorSlug: existingArticle.author?.slug,
        },
        {
          slug: updatedArticle.slug,
          categorySlug: updatedArticle.category?.slug,
          parentCategorySlug: updatedArticle.category?.parent?.slug,
          authorSlug: updatedArticle.author?.slug,
        },
      ]);
    }

    const message = isNowPublished
      ? "Article published successfully."
      : isNowScheduled
        ? "Article scheduled for publication."
        : "Article saved as draft.";

    return NextResponse.json({
      success: true,
      article: updatedArticle,
      message,
    });
  } catch (error) {
    console.error("[API_UPDATE_ARTICLE_ERROR]", error);
    return NextResponse.json(
      { error: "Something went wrong while updating the article. Please try again." },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request, { params }: RouteParams) {
  try {
    const { authorized, errorResponse } = await validateAdminSession();
    if (!authorized) return errorResponse!;

    const { id } = await params;
    const articleToDelete = await prisma.article.findUnique({
      where: { id },
      include: {
        category: { include: { parent: true } },
        author: { select: { slug: true } },
      },
    });

    if (!articleToDelete) {
      return NextResponse.json({ error: "Article not found" }, { status: 404 });
    }

    await prisma.articleSlugRedirect.deleteMany({
      where: { articleId: id },
    });

    await prisma.article.delete({
      where: { id },
    });

    if (articleToDelete.status === "published") {
      revalidatePublicArticlePaths({
        slug: articleToDelete.slug,
        categorySlug: articleToDelete.category?.slug,
        parentCategorySlug: articleToDelete.category?.parent?.slug,
        authorSlug: articleToDelete.author?.slug,
      });
    }

    return NextResponse.json({
      success: true,
      message: "Article deleted successfully.",
    });
  } catch (error) {
    console.error("[API_DELETE_ARTICLE_ERROR]", error);
    return NextResponse.json(
      { error: "Something went wrong while deleting the article. Please try again." },
      { status: 500 }
    );
  }
}
