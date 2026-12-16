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

export async function GET(req: Request) {
  try {
    const { authorized, errorResponse } = await validateAdminSession();
    if (!authorized) return errorResponse!;

    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status");

    const whereClause: { status?: string } = {};
    if (status && (status === "published" || status === "draft" || status === "scheduled")) {
      whereClause.status = status;
    }

    const articles = await prisma.article.findMany({
      where: whereClause,
      include: {
        category: {
          select: { id: true, name: true, slug: true },
        },
        author: {
          select: { id: true, name: true },
        },
        company: {
          select: { id: true, name: true, slug: true },
        },
        tags: {
          select: { id: true, name: true, slug: true },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return NextResponse.json({ success: true, articles });
  } catch (error) {
    console.error("[API_GET_ARTICLES_ERROR]", error);
    return NextResponse.json(
      { error: "Something went wrong while retrieving articles." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const { authorized, errorResponse, session } = await validateAdminSession();
    if (!authorized) return errorResponse!;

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

    // Check slug uniqueness
    const existingArticle = await prisma.article.findUnique({
      where: { slug: data.slug },
    });

    if (existingArticle) {
      return NextResponse.json(
        { error: "An article with this URL slug already exists. Please choose a different slug." },
        { status: 409 }
      );
    }

    // Sanitize rich text HTML
    const sanitizedHtml = sanitizeArticleContent(data.content);
    const sanitizedHtmlHi = data.contentHi ? sanitizeArticleContent(data.contentHi) : null;

    // Resolve Tags (find or create)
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

    const isPublished = data.status === "published";
    const isScheduled = data.status === "scheduled";
    let scheduledPublishAt: Date | null = null;
    let scheduledAt: Date | null = null;
    let scheduledById: string | null = null;
    let scheduledByEmail: string | null = null;

    if (isScheduled) {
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
    }

    const publishedAt = isPublished ? new Date() : null;

    // Only replace currently featured published story when this article is actually published now
    if (isPublished && data.isFeatured) {
      await clearPublishedFeaturedConflicts(prisma);
    }

    const newArticle = await prisma.article.create({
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
        category: {
          include: { parent: true },
        },
        author: {
          select: { slug: true },
        },
      },
    });

    // Revalidate public caches only if published immediately (scheduled/draft stay hidden)
    if (isPublished) {
      revalidatePublicArticlePaths({
        slug: newArticle.slug,
        categorySlug: newArticle.category?.slug,
        parentCategorySlug: newArticle.category?.parent?.slug,
        authorSlug: newArticle.author?.slug,
      });
    }

    const message = isPublished
      ? "Article published successfully."
      : isScheduled
        ? "Article scheduled for publication."
        : "Article saved as draft.";

    return NextResponse.json(
      {
        success: true,
        article: newArticle,
        message,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[API_CREATE_ARTICLE_ERROR]", error);
    return NextResponse.json(
      { error: "Something went wrong while saving the article. Please try again." },
      { status: 500 }
    );
  }
}
