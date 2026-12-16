import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { validateAdminSession } from "@/lib/auth";
import { generateSlug, sanitizeArticleContent } from "@/lib/validations/article";
import { validateImageUrlInput } from "@/lib/urlSafety";

interface RouteParams {
  params: Promise<{ id: string }>;
}

const autosaveSchema = z.object({
  title: z.string().max(300).optional(),
  slug: z.string().max(300).optional(),
  summary: z.string().max(1000).optional(),
  content: z.string().optional(),
  imageUrl: z.string().max(2000).optional().nullable(),
  categoryId: z.string().optional().nullable(),
  companyId: z.string().optional().nullable(),
  authorId: z.string().optional().nullable(),
  tags: z.array(z.string().max(60)).max(50).optional(),
  isFeatured: z.boolean().optional(),
  isTopStory: z.boolean().optional(),
  topStoryOrder: z.number().int().optional(),
  seoTitle: z.string().max(120).optional().nullable(),
  seoDescription: z.string().max(320).optional().nullable(),
  focusKeyword: z.string().max(100).optional().nullable(),
  canonicalUrl: z.string().max(500).optional().nullable(),
  ogTitle: z.string().max(120).optional().nullable(),
  ogDescription: z.string().max(320).optional().nullable(),
  ogImageUrl: z.string().max(2000).optional().nullable(),
  imageAlt: z.string().max(300).optional().nullable(),
  sourceAttribution: z.string().max(300).optional().nullable(),
  imageCredit: z.string().max(200).optional().nullable(),
  isSponsored: z.boolean().optional(),
  sponsorName: z.string().max(200).optional().nullable(),
  sponsorDisclosure: z.string().max(500).optional().nullable(),
  expectedUpdatedAt: z.string().optional().nullable(),
});

/**
 * Debounced draft autosave endpoint.
 * - Strictly restricted to existing "draft" articles (never modifies scheduled/published stories).
 * - Never changes status or publishedAt.
 * - Enforces optimistic concurrency using expectedUpdatedAt so parallel editors are never silently overwritten.
 */
export async function PATCH(req: Request, { params }: RouteParams) {
  try {
    const { authorized, errorResponse } = await validateAdminSession();
    if (!authorized) return errorResponse!;

    const { id } = await params;
    const existingArticle = await prisma.article.findUnique({ where: { id } });
    if (!existingArticle) {
      return NextResponse.json({ error: "Article not found." }, { status: 404 });
    }

    if (existingArticle.status !== "draft") {
      return NextResponse.json(
        {
          error:
            "Autosave to database is only permitted for draft articles. Published and scheduled articles require explicit save.",
        },
        { status: 409 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const parsed = autosaveSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid autosave payload." }, { status: 400 });
    }

    const data = parsed.data;

    if (data.expectedUpdatedAt) {
      const expectedTime = new Date(data.expectedUpdatedAt).getTime();
      const serverTime = existingArticle.updatedAt.getTime();
      if (!Number.isNaN(expectedTime) && Math.abs(serverTime - expectedTime) > 1500) {
        return NextResponse.json(
          {
            error:
              "Another editing session updated this draft. Please reload before continuing to avoid overwriting newer changes.",
            conflict: true,
            serverUpdatedAt: existingArticle.updatedAt.toISOString(),
          },
          { status: 409 }
        );
      }
    }

    // Validate optional featured image URL strictly before writing
    let nextImageUrl: string | null | undefined = undefined;
    if (data.imageUrl !== undefined) {
      const rawImg = (data.imageUrl || "").trim();
      if (!rawImg) {
        nextImageUrl = null;
      } else {
        const imgCheck = validateImageUrlInput(rawImg);
        if (!imgCheck.valid) {
          return NextResponse.json(
            { error: imgCheck.error || "Invalid featured image URL." },
            { status: 400 }
          );
        }
        nextImageUrl = imgCheck.url || null;
      }
    }

    // Safely resolve slug only if unique
    let nextSlug: string | undefined = undefined;
    if (typeof data.slug === "string" && data.slug.trim()) {
      const candidateSlug = generateSlug(data.slug);
      if (candidateSlug && candidateSlug !== existingArticle.slug) {
        const conflict = await prisma.article.findUnique({
          where: { slug: candidateSlug },
          select: { id: true },
        });
        if (!conflict || conflict.id === id) {
          nextSlug = candidateSlug;
        }
      }
    }

    const sanitizedContent =
      typeof data.content === "string" ? sanitizeArticleContent(data.content) : undefined;

    let tagIds: string[] | undefined = undefined;
    if (Array.isArray(data.tags)) {
      tagIds = [];
      for (const rawTag of data.tags) {
        const trimmed = rawTag.trim();
        if (!trimmed) continue;
        const tagSlug = generateSlug(trimmed);
        if (!tagSlug) continue;
        const tagRecord = await prisma.tag.upsert({
          where: { slug: tagSlug },
          update: { name: trimmed },
          create: { name: trimmed, slug: tagSlug, articleIds: [] },
        });
        tagIds.push(tagRecord.id);
      }
    }

    const updated = await prisma.article.update({
      where: { id },
      data: {
        ...(typeof data.title === "string" && data.title.trim()
          ? { title: data.title.trim() }
          : {}),
        ...(nextSlug ? { slug: nextSlug } : {}),
        ...(typeof data.summary === "string" ? { summary: data.summary.trim() } : {}),
        ...(sanitizedContent !== undefined ? { content: sanitizedContent } : {}),
        ...(nextImageUrl !== undefined ? { imageUrl: nextImageUrl } : {}),
        ...(data.categoryId !== undefined ? { categoryId: data.categoryId || null } : {}),
        ...(data.companyId !== undefined ? { companyId: data.companyId || null } : {}),
        ...(data.authorId !== undefined ? { authorId: data.authorId || null } : {}),
        ...(tagIds !== undefined ? { tagIds } : {}),
        ...(data.isFeatured !== undefined ? { isFeatured: data.isFeatured } : {}),
        ...(data.isTopStory !== undefined ? { isTopStory: data.isTopStory } : {}),
        ...(data.topStoryOrder !== undefined ? { topStoryOrder: data.topStoryOrder } : {}),
        ...(data.seoTitle !== undefined ? { seoTitle: data.seoTitle?.trim() || null } : {}),
        ...(data.seoDescription !== undefined
          ? { seoDescription: data.seoDescription?.trim() || null }
          : {}),
        ...(data.focusKeyword !== undefined
          ? { focusKeyword: data.focusKeyword?.trim() || null }
          : {}),
        ...(data.canonicalUrl !== undefined
          ? { canonicalUrl: data.canonicalUrl?.trim() || null }
          : {}),
        ...(data.ogTitle !== undefined ? { ogTitle: data.ogTitle?.trim() || null } : {}),
        ...(data.ogDescription !== undefined
          ? { ogDescription: data.ogDescription?.trim() || null }
          : {}),
        ...(data.ogImageUrl !== undefined
          ? { ogImageUrl: data.ogImageUrl?.trim() || null }
          : {}),
        ...(data.imageAlt !== undefined ? { imageAlt: data.imageAlt?.trim() || null } : {}),
        ...(data.sourceAttribution !== undefined
          ? { sourceAttribution: data.sourceAttribution?.trim() || null }
          : {}),
        ...(data.imageCredit !== undefined
          ? { imageCredit: data.imageCredit?.trim() || null }
          : {}),
        ...(data.isSponsored !== undefined ? { isSponsored: data.isSponsored } : {}),
        ...(data.sponsorName !== undefined
          ? { sponsorName: data.sponsorName?.trim() || null }
          : {}),
        ...(data.sponsorDisclosure !== undefined
          ? { sponsorDisclosure: data.sponsorDisclosure?.trim() || null }
          : {}),
      },
      select: {
        id: true,
        updatedAt: true,
        status: true,
      },
    });

    return NextResponse.json({
      success: true,
      updatedAt: updated.updatedAt.toISOString(),
      status: updated.status,
    });
  } catch (error) {
    console.error("[API_AUTOSAVE_ERROR]", error);
    return NextResponse.json(
      { error: "Failed to autosave draft." },
      { status: 500 }
    );
  }
}
