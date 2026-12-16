import { v2 as cloudinary } from "cloudinary";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true,
});

export function isCloudinaryConfigured(): boolean {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
    process.env.CLOUDINARY_API_KEY &&
    process.env.CLOUDINARY_API_SECRET
  );
}

export interface CloudinaryUploadResult {
  secure_url: string;
  public_id: string;
  width?: number;
  height?: number;
  bytes?: number;
  format?: string;
}

export async function uploadBufferToCloudinary(
  buffer: Buffer,
  publicId?: string
): Promise<CloudinaryUploadResult> {
  return new Promise((resolve, reject) => {
    const options: Record<string, unknown> = {
      folder: "goccorp-news",
      resource_type: "image",
      transformation: [
        { width: 1600, crop: "limit", quality: "auto", fetch_format: "auto" },
      ],
    };

    if (publicId) {
      options.public_id = publicId;
    }

    const uploadStream = cloudinary.uploader.upload_stream(
      options,
      (error, result) => {
        if (error || !result) {
          return reject(error || new Error("Cloudinary upload failed: No result returned"));
        }
        resolve({
          secure_url: result.secure_url,
          public_id: result.public_id,
          width: typeof result.width === "number" ? result.width : undefined,
          height: typeof result.height === "number" ? result.height : undefined,
          bytes: typeof result.bytes === "number" ? result.bytes : undefined,
          format: typeof result.format === "string" ? result.format : undefined,
        });
      }
    );

    uploadStream.end(buffer);
  });
}

export async function deleteFromCloudinary(publicId: string): Promise<boolean> {
  if (!publicId || !isCloudinaryConfigured()) return false;
  const result = await cloudinary.uploader.destroy(publicId, {
    resource_type: "image",
    invalidate: true,
  });
  return result?.result === "ok" || result?.result === "not found";
}

export async function uploadUrlToCloudinary(
  url: string
): Promise<CloudinaryUploadResult> {
  const result = await cloudinary.uploader.upload(url, {
    folder: "goccorp-news",
    resource_type: "image",
    transformation: [
      { width: 1600, crop: "limit", quality: "auto", fetch_format: "auto" },
    ],
  });

  return {
    secure_url: result.secure_url,
    public_id: result.public_id,
  };
}

