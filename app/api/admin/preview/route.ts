import { NextResponse } from "next/server";
import crypto from "crypto";
import prisma from "@/lib/prisma";
import { validateAdminSession } from "@/lib/auth";
import { sanitizeArticleContent } from "@/lib/validations/article";
import { validateImageUrlInput } from "@/lib/urlSafety";

const PREVIEW_TTL_MS = 60 * 60 * 1000; // 60 minutes

export async function POST(req: Request) {
  try {
    const { authorized, errorResponse, session } = await validateAdminSession();
    if (!authorized) return errorResponse!;

    const body = await req.json().catch(() => ({}));
    const rawToken = crypto.randomBytes(24).toString("base64url");
    const tokenHash = crypto.createHash("sha256").update(rawToken, "utf8").digest("hex");

    const imageCheck =
      typeof body.imageUrl === "string" && body.imageUrl.trim()
        ? validateImageUrlInput(body.imageUrl)
        : null;

    const safePayload = {
      id: typeof body.articleId === "string" ? body.articleId : "preview",
      title: String(body.title || "Untitled Draft Article").slice(0, 300),
      slug: String(body.slug || "preview-article").slice(0, 300),
      summary: String(body.summary || "").slice(0, 1000),
      content: sanitizeArticleContent(String(body.content || "<p></p>")),
      imageUrl: imageCheck?.valid ? imageCheck.url || null : null,
      publishedAt: body.publishedAt || null,
      createdAt: new Date().toISOString(),
      author: body.authorName ? { name: String(body.authorName) } : null,
      category: body.categoryName
        ? {
            name: String(body.categoryName),
            slug: String(body.categorySlug || "news"),
          }
        : null,
      company: body.companyName
        ? {
            name: String(body.companyName),
            slug: String(body.companySlug || "company"),
            sector: body.companySector ? String(body.companySector) : null,
          }
        : null,
      tags: Array.isArray(body.tags)
        ? body.tags.slice(0, 20).map((t: unknown, i: number) => ({
            id: `preview-tag-${i}`,
            name: String(t),
          }))
        : [],
      previewStatus: String(body.status || "draft"),
      scheduledDisplay: typeof body.scheduledDisplay === "string" ? body.scheduledDisplay : null,
    };

    const rawUserId = (session?.user as { id?: string } | undefined)?.id;
    const createdById =
      rawUserId && /^[a-fA-F0-9]{24}$/.test(rawUserId) ? rawUserId : null;
    const expiresAt = new Date(Date.now() + PREVIEW_TTL_MS);

    // Opportunistically clean up expired previews
    await prisma.articlePreview.deleteMany({
      where: { expiresAt: { lt: new Date() } },
    });

    const preview = await prisma.articlePreview.create({
      data: {
        tokenHash,
        articleId:
          typeof body.articleId === "string" && /^[a-fA-F0-9]{24}$/.test(body.articleId)
            ? body.articleId
            : null,
        payloadJson: JSON.stringify(safePayload),
        createdById,
        createdByEmail: session?.user?.email || null,
        expiresAt,
      },
    });

    return NextResponse.json(
      {
        success: true,
        previewUrl: `/admin/preview/${preview.id}?token=${encodeURIComponent(rawToken)}`,
        expiresAt: expiresAt.toISOString(),
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("[API_PREVIEW_CREATE_ERROR]", error);
    return NextResponse.json(
      { error: "Failed to generate preview link." },
      { status: 500 }
    );
  }
}
