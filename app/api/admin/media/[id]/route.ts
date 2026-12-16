import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { validateAdminSession } from "@/lib/auth";
import { deleteEditorialMediaAsset } from "@/lib/mediaStorage";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function PATCH(req: Request, { params }: RouteParams) {
  try {
    const { authorized, errorResponse } = await validateAdminSession();
    if (!authorized) return errorResponse!;

    const { id } = await params;
    const body = await req.json().catch(() => ({}));

    const altText =
      typeof body.altText === "string" ? body.altText.trim().slice(0, 300) || null : undefined;
    const caption =
      typeof body.caption === "string" ? body.caption.trim().slice(0, 500) || null : undefined;
    const credit =
      typeof body.credit === "string" ? body.credit.trim().slice(0, 200) || null : undefined;
    const filename =
      typeof body.filename === "string" && body.filename.trim()
        ? body.filename.trim().slice(0, 120)
        : undefined;

    const existing = await prisma.mediaAsset.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Media asset not found." }, { status: 404 });
    }

    const updated = await prisma.mediaAsset.update({
      where: { id },
      data: {
        ...(altText !== undefined ? { altText } : {}),
        ...(caption !== undefined ? { caption } : {}),
        ...(credit !== undefined ? { credit } : {}),
        ...(filename !== undefined ? { filename } : {}),
      },
    });

    return NextResponse.json({ success: true, asset: updated });
  } catch (error) {
    console.error("[API_MEDIA_PATCH_ERROR]", error);
    return NextResponse.json(
      { error: "Failed to update media metadata." },
      { status: 500 }
    );
  }
}

export async function DELETE(_req: Request, { params }: RouteParams) {
  try {
    const { authorized, errorResponse } = await validateAdminSession();
    if (!authorized) return errorResponse!;

    const { id } = await params;
    const asset = await prisma.mediaAsset.findUnique({ where: { id } });
    if (!asset) {
      return NextResponse.json({ error: "Media asset not found." }, { status: 404 });
    }

    const [referencingArticles, referencingAuthors, referencingCompanies] = await Promise.all([
      prisma.article.findMany({
        where: {
          OR: [
            { imageUrl: asset.url },
            { content: { contains: asset.url } },
            { contentHi: { contains: asset.url } },
          ],
        },
        select: { id: true, title: true, status: true },
        take: 10,
      }),
      prisma.author.findMany({
        where: { imageUrl: asset.url },
        select: { id: true, name: true },
        take: 5,
      }),
      prisma.company.findMany({
        where: { logoUrl: asset.url },
        select: { id: true, name: true },
        take: 5,
      }),
    ]);

    if (
      referencingArticles.length > 0 ||
      referencingAuthors.length > 0 ||
      referencingCompanies.length > 0
    ) {
      return NextResponse.json(
        {
          error:
            "Cannot delete this image because it is still referenced by existing site content.",
          referencingArticles,
          referencingAuthors,
          referencingCompanies,
        },
        { status: 409 }
      );
    }

    if (asset.publicId) {
      await deleteEditorialMediaAsset(asset.storageProvider, asset.publicId);
    }

    await prisma.mediaAsset.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[API_MEDIA_DELETE_ERROR]", error);
    return NextResponse.json(
      { error: "Failed to delete media asset." },
      { status: 500 }
    );
  }
}
