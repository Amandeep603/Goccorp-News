import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { validateAdminSession } from "@/lib/auth";
import { validateImageUrlInput } from "@/lib/urlSafety";
import { getMediaStorageStatus } from "@/lib/mediaStorage";

function inferFilenameFromUrl(urlStr: string): string {
  try {
    const u = new URL(urlStr, "https://www.govcorpnews.com");
    const seg = u.pathname.split("/").filter(Boolean).pop() || "image";
    return seg.slice(0, 120);
  } catch {
    return "image";
  }
}

function inferProviderFromUrl(urlStr: string): string {
  if (urlStr.includes("res.cloudinary.com/")) return "cloudinary";
  if (urlStr.includes("blob.vercel-storage.com")) return "vercel-blob";
  return "external";
}

function inferMimeFromFilename(name: string): string {
  const lower = name.toLowerCase();
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".gif")) return "image/gif";
  if (lower.endsWith(".avif")) return "image/avif";
  return "image/jpeg";
}

async function syncExistingSiteImages(): Promise<number> {
  const [articles, authors, companies, existingAssets] = await Promise.all([
    prisma.article.findMany({
      select: { imageUrl: true, title: true, content: true, createdAt: true },
      orderBy: { createdAt: "desc" },
      take: 300,
    }),
    prisma.author.findMany({
      where: { imageUrl: { not: null } },
      select: { imageUrl: true, name: true },
    }),
    prisma.company.findMany({
      where: { logoUrl: { not: null } },
      select: { logoUrl: true, name: true },
    }),
    prisma.mediaAsset.findMany({ select: { url: true } }),
  ]);

  const knownUrls = new Set(existingAssets.map((a) => a.url));
  const candidates = new Map<string, { altText: string | null; createdAt?: Date }>();

  const consider = (raw: string | null | undefined, altHint: string | null, createdAt?: Date) => {
    if (!raw || raw.startsWith("data:") || raw.includes("placehold.co")) return;
    const check = validateImageUrlInput(raw);
    if (!check.valid || !check.url) return;
    if (knownUrls.has(check.url) || candidates.has(check.url)) return;
    candidates.set(check.url, { altText: altHint, createdAt });
  };

  for (const a of articles) {
    consider(a.imageUrl, a.title ? a.title.slice(0, 200) : null, a.createdAt);
    if (a.content) {
      const matches = a.content.matchAll(/<img[^>]+src=["']([^"']+)["']/gi);
      for (const m of matches) {
        consider(m[1], null, a.createdAt);
      }
    }
  }
  for (const au of authors) {
    consider(au.imageUrl, au.name ? `Author: ${au.name}` : null);
  }
  for (const co of companies) {
    consider(co.logoUrl, co.name ? `${co.name} Logo` : null);
  }

  let createdCount = 0;
  for (const [url, meta] of candidates.entries()) {
    const filename = inferFilenameFromUrl(url);
    try {
      await prisma.mediaAsset.create({
        data: {
          url,
          publicId: null,
          storageProvider: inferProviderFromUrl(url),
          filename,
          mimeType: inferMimeFromFilename(filename),
          sizeBytes: 0,
          altText: meta.altText,
          createdAt: meta.createdAt || new Date(),
        },
      });
      createdCount += 1;
    } catch {
      // Skip concurrent duplicate URL
    }
  }

  return createdCount;
}

export async function GET(req: Request) {
  try {
    const { authorized, errorResponse } = await validateAdminSession();
    if (!authorized) return errorResponse!;

    const { searchParams } = new URL(req.url);
    const q = (searchParams.get("q") || "").trim();
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
    const limit = Math.min(48, Math.max(6, parseInt(searchParams.get("limit") || "18", 10) || 18));
    const skip = (page - 1) * limit;

    // Seed MediaAsset library index non-destructively from existing articles/authors/companies once if empty
    const totalBefore = await prisma.mediaAsset.count();
    if (totalBefore === 0 && !q) {
      await syncExistingSiteImages();
    }

    const whereClause = q
      ? {
          OR: [
            { filename: { contains: q, mode: "insensitive" as const } },
            { altText: { contains: q, mode: "insensitive" as const } },
            { caption: { contains: q, mode: "insensitive" as const } },
            { credit: { contains: q, mode: "insensitive" as const } },
            { url: { contains: q, mode: "insensitive" as const } },
          ],
        }
      : {};

    const [assets, total] = await Promise.all([
      prisma.mediaAsset.findMany({
        where: whereClause,
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
      prisma.mediaAsset.count({ where: whereClause }),
    ]);

    return NextResponse.json({
      success: true,
      assets,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
      storage: getMediaStorageStatus(),
    });
  } catch (error) {
    console.error("[API_MEDIA_GET_ERROR]", error);
    return NextResponse.json(
      { error: "Failed to load media library." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const { authorized, errorResponse } = await validateAdminSession();
    if (!authorized) return errorResponse!;

    const body = await req.json().catch(() => ({}));
    if (body?.action === "sync-existing") {
      const importedCount = await syncExistingSiteImages();
      return NextResponse.json({ success: true, importedCount });
    }

    return NextResponse.json({ error: "Unsupported media action." }, { status: 400 });
  } catch (error) {
    console.error("[API_MEDIA_POST_ERROR]", error);
    return NextResponse.json(
      { error: "Failed to process media request." },
      { status: 500 }
    );
  }
}
