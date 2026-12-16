import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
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

export async function PATCH(req: Request, { params }: RouteParams) {
  try {
    const { authorized, errorResponse, session } = await validateAdminSession();
    if (!authorized) return errorResponse!;

    const { id } = await params;
    const body = await req.json().catch(() => ({}));
    const requestedStatus = body.status as "draft" | "scheduled" | "published" | undefined;

    const existing = await prisma.article.findUnique({
      where: { id },
      include: {
        category: { include: { parent: true } },
        author: { select: { slug: true } },
      },
    });

    if (!existing) {
      return NextResponse.json({ error: "Article not found" }, { status: 404 });
    }

    const targetStatus: "draft" | "scheduled" | "published" =
      requestedStatus === "draft" ||
      requestedStatus === "scheduled" ||
      requestedStatus === "published"
        ? requestedStatus
        : existing.status === "published"
          ? "draft"
          : "published";

    if (targetStatus === "scheduled") {
      if (!existing.title?.trim() || !existing.summary?.trim() || !existing.content?.trim()) {
        return NextResponse.json(
          { error: "Title, summary, and content are required before scheduling an article." },
          { status: 400 }
        );
      }
      const resolved = resolveScheduleUtcFromInput({
        scheduledPublishAt: body.scheduledPublishAt,
        scheduledDateIst: body.scheduledDateIst,
        scheduledTimeIst: body.scheduledTimeIst,
      });
      const validation = validateScheduledPublishAt(resolved.date);
      if (!validation.valid) {
        return NextResponse.json(
          { error: resolved.error || validation.error },
          { status: 400 }
        );
      }

      const rawUserId = (session?.user as { id?: string } | undefined)?.id;
      const scheduledById =
        rawUserId && /^[a-fA-F0-9]{24}$/.test(rawUserId) ? rawUserId : null;

      const updated = await prisma.article.update({
        where: { id },
        data: {
          status: "scheduled",
          publishedAt: null,
          scheduledPublishAt: validation.date,
          scheduledAt: new Date(),
          scheduledById,
          scheduledByEmail: session?.user?.email || null,
          publishLockUntil: null,
          publishError: null,
        },
      });

      if (existing.status === "published") {
        revalidatePublicArticlePaths({
          slug: existing.slug,
          categorySlug: existing.category?.slug,
          parentCategorySlug: existing.category?.parent?.slug,
          authorSlug: existing.author?.slug,
        });
      }

      return NextResponse.json({
        success: true,
        status: updated.status,
        publishedAt: null,
        scheduledPublishAt: updated.scheduledPublishAt?.toISOString() || null,
        message: "Article scheduled successfully.",
      });
    }

    if (targetStatus === "published") {
      if (!existing.title?.trim() || !existing.summary?.trim() || !existing.content?.trim()) {
        return NextResponse.json(
          { error: "Title, summary, and content are required before publishing an article." },
          { status: 400 }
        );
      }
      if (existing.isFeatured) {
        await clearPublishedFeaturedConflicts(prisma, existing.id);
      }

      const publishedAt =
        existing.status === "published" && existing.publishedAt
          ? existing.publishedAt
          : new Date();

      const updated = await prisma.article.update({
        where: { id },
        data: {
          status: "published",
          publishedAt,
          scheduledPublishAt: null,
          publishLockUntil: null,
          publishError: null,
        },
      });

      revalidatePublicArticlePaths({
        slug: existing.slug,
        categorySlug: existing.category?.slug,
        parentCategorySlug: existing.category?.parent?.slug,
        authorSlug: existing.author?.slug,
      });

      return NextResponse.json({
        success: true,
        status: updated.status,
        publishedAt: updated.publishedAt?.toISOString() || null,
        scheduledPublishAt: null,
        message: "Article published immediately.",
      });
    }

    // Transition to draft (also cancels any schedule)
    const updated = await prisma.article.update({
      where: { id },
      data: {
        status: "draft",
        publishedAt: null,
        scheduledPublishAt: null,
        scheduledAt: null,
        publishLockUntil: null,
        publishError: null,
      },
    });

    if (existing.status === "published") {
      revalidatePublicArticlePaths({
        slug: existing.slug,
        categorySlug: existing.category?.slug,
        parentCategorySlug: existing.category?.parent?.slug,
        authorSlug: existing.author?.slug,
      });
    }

    return NextResponse.json({
      success: true,
      status: updated.status,
      publishedAt: null,
      scheduledPublishAt: null,
      message:
        existing.status === "scheduled"
          ? "Schedule cancelled. Article moved to drafts."
          : "Article moved to drafts.",
    });
  } catch (error) {
    console.error("[API_STATUS_TOGGLE_ERROR]", error);
    return NextResponse.json(
      { error: "Something went wrong while updating article status." },
      { status: 500 }
    );
  }
}
