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
}

export async function uploadBufferToCloudinary(
  buffer: Buffer,
  publicId?: string
): Promise<CloudinaryUploadResult> {
  return new Promise((resolve, reject) => {
    const options: Record<string, any> = {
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
        });
      }
    );

    uploadStream.end(buffer);
  });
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

