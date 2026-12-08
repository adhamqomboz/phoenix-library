import type { UploadFolder, UploadResult } from "@phoenix/shared";
import { v2 as cloudinary } from "cloudinary";

import { cloudinaryEnabled, env } from "../config/env";
import { AppError, badRequest } from "./errors";
import { logger } from "./logger";

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const ALLOWED_IMAGE_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

if (cloudinaryEnabled) {
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
    secure: true,
  });
}

export interface UploadBackend {
  uploadBuffer(buffer: Buffer, folder: UploadFolder): Promise<UploadResult>;
  destroy(publicId: string): Promise<void>;
}

const defaultBackend: UploadBackend = {
  uploadBuffer(buffer: Buffer, folder: UploadFolder): Promise<UploadResult> {
    if (!cloudinaryEnabled) {
      throw new AppError(503, "CLOUDINARY_NOT_CONFIGURED", "Image uploads are not configured on this server");
    }
    return new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: `${env.CLOUDINARY_FOLDER}/${folder}`,
          resource_type: "image",
          allowed_formats: ["jpg", "jpeg", "png", "webp"],
        },
        (err, result) => {
          if (err || !result) {
            logger.error({ err }, "Cloudinary upload failed");
            return reject(new AppError(502, "UPLOAD_FAILED", "Image upload failed"));
          }
          resolve({ url: result.secure_url, publicId: result.public_id });
        },
      );
      stream.end(buffer);
    });
  },

  async destroy(publicId: string): Promise<void> {
    if (!cloudinaryEnabled || !publicId) return;
    try {
      await cloudinary.uploader.destroy(publicId, { resource_type: "image" });
    } catch (err) {
      logger.warn({ err, publicId }, "Failed to delete old image from Cloudinary");
    }
  },
};

let backend: UploadBackend = defaultBackend;

/** Allows tests to substitute an in-memory upload backend without network calls. */
export function setUploadBackend(next?: UploadBackend) {
  backend = next ?? defaultBackend;
}

export async function uploadImageBuffer(file: Express.Multer.File | undefined, folder: UploadFolder): Promise<UploadResult> {
  if (!file) throw badRequest("An image file is required");
  if (!ALLOWED_IMAGE_MIME_TYPES.has(file.mimetype)) {
    throw badRequest("Only JPEG, PNG and WebP images are allowed");
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw badRequest("Image exceeds the 5 MB limit");
  }
  return backend.uploadBuffer(file.buffer, folder);
}

export async function deleteCloudinaryImage(publicId: string | null | undefined): Promise<void> {
  if (!publicId) return;
  await backend.destroy(publicId);
}
