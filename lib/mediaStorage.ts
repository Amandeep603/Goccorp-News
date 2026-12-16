import {
  deleteFromCloudinary,
  isCloudinaryConfigured,
  uploadBufferToCloudinary,
} from "@/lib/cloudinary";

export interface MediaStorageStatus {
  configured: boolean;
  provider: "cloudinary" | "unconfigured";
  message?: string;
}

export interface UploadedMediaResult {
  url: string;
  publicId: string;
  provider: "cloudinary";
  width?: number;
  height?: number;
  bytes?: number;
}

/**
 * Reuses the existing Cloudinary image storage infrastructure without falling back
 * to temporary local disk storage.
 */
export function getMediaStorageStatus(): MediaStorageStatus {
  if (isCloudinaryConfigured()) {
    return {
      configured: true,
      provider: "cloudinary",
    };
  }

  return {
    configured: false,
    provider: "unconfigured",
    message:
      "Durable media storage is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in server environment variables.",
  };
}

export async function uploadEditorialImageBuffer(
  buffer: Buffer,
  publicId: string
): Promise<UploadedMediaResult> {
  const status = getMediaStorageStatus();
  if (!status.configured) {
    throw new Error(status.message || "Media storage is not configured.");
  }

  const uploaded = await uploadBufferToCloudinary(buffer, publicId);
  return {
    url: uploaded.secure_url,
    publicId: uploaded.public_id,
    provider: "cloudinary",
    width: uploaded.width,
    height: uploaded.height,
    bytes: uploaded.bytes,
  };
}

export async function deleteEditorialMediaAsset(
  provider: string,
  publicId: string | null | undefined
): Promise<boolean> {
  if (!publicId) return false;
  if (provider === "cloudinary" && isCloudinaryConfigured()) {
    return deleteFromCloudinary(publicId);
  }
  return false;
}
