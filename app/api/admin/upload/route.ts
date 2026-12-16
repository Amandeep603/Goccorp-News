import { NextResponse } from "next/server";
import path from "path";
import crypto from "crypto";
import { validateAdminSession } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { inspectImageBuffer } from "@/lib/imageMetadata";
import {
  getMediaStorageStatus,
  uploadEditorialImageBuffer,
} from "@/lib/mediaStorage";

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
const ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
];

function sanitizeFilename(rawName: string, fallbackExt: string): string {
  const base = path
    .basename(rawName || "image", path.extname(rawName || ""))
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  return `${base || "image"}${fallbackExt}`;
}

export async function POST(req: Request) {
  try {
    const { authorized, errorResponse, session } = await validateAdminSession();
    if (!authorized) return errorResponse!;

    const storage = getMediaStorageStatus();
    if (!storage.configured) {
      return NextResponse.json(
        { error: storage.message || "Durable media storage is not configured." },
        { status: 503 }
      );
    }

    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const rawAlt = formData.get("altText");
    const rawCaption = formData.get("caption");
    const rawCredit = formData.get("credit");

    if (!file) {
      return NextResponse.json({ error: "No file uploaded." }, { status: 400 });
    }

    if (file.type && !ALLOWED_MIME_TYPES.includes(file.type.toLowerCase())) {
      return NextResponse.json(
        { error: "Invalid file type. Only JPG, PNG, WEBP, GIF, and AVIF images are allowed." },
        { status: 400 }
      );
    }

    if (file.size <= 0 || file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: "File must be greater than 0 bytes and at most 5MB." },
        { status: 400 }
      );
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    const inspection = inspectImageBuffer(buffer);
    if (!inspection.valid || !inspection.mimeType || !inspection.extension) {
      return NextResponse.json(
        { error: inspection.error || "Invalid image file." },
        { status: 400 }
      );
    }

    const uniqueId = crypto.randomUUID();
    const displayFilename = sanitizeFilename(file.name, inspection.extension);
    const uniqueName = `${uniqueId}${inspection.extension}`;

    const uploaded = await uploadEditorialImageBuffer(buffer, uniqueId);

    const altText =
      typeof rawAlt === "string" && rawAlt.trim() ? rawAlt.trim().slice(0, 300) : null;
    const caption =
      typeof rawCaption === "string" && rawCaption.trim()
        ? rawCaption.trim().slice(0, 500)
        : null;
    const credit =
      typeof rawCredit === "string" && rawCredit.trim()
        ? rawCredit.trim().slice(0, 200)
        : null;

    const rawUserId = (session?.user as { id?: string } | undefined)?.id;
    const uploadedById =
      rawUserId && /^[a-fA-F0-9]{24}$/.test(rawUserId) ? rawUserId : null;
    const uploadedByEmail = session?.user?.email || null;

    const asset = await prisma.mediaAsset.upsert({
      where: { url: uploaded.url },
      update: {
        publicId: uploaded.publicId,
        storageProvider: uploaded.provider,
        filename: displayFilename,
        mimeType: inspection.mimeType,
        sizeBytes: uploaded.bytes || buffer.length,
        width: uploaded.width ?? inspection.width ?? null,
        height: uploaded.height ?? inspection.height ?? null,
        altText,
        caption,
        credit,
      },
      create: {
        url: uploaded.url,
        publicId: uploaded.publicId,
        storageProvider: uploaded.provider,
        filename: displayFilename,
        mimeType: inspection.mimeType,
        sizeBytes: uploaded.bytes || buffer.length,
        width: uploaded.width ?? inspection.width ?? null,
        height: uploaded.height ?? inspection.height ?? null,
        altText,
        caption,
        credit,
        uploadedById,
        uploadedByEmail,
      },
    });

    return NextResponse.json({
      success: true,
      url: uploaded.url,
      filename: uniqueName,
      asset,
    });
  } catch (error: unknown) {
    console.error("Upload handler error:", error instanceof Error ? error.message : error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Something went wrong while uploading the file.",
      },
      { status: 500 }
    );
  }
}
