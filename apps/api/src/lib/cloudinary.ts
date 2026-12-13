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

/** Turns a Cloudinary failure into an error that says whose fault it is. */
function uploadError(httpCode: number | undefined): AppError {
  if (httpCode === 403) {
    // Valid key, but its role lacks the "create" permission on assets.
    return new AppError(
      503,
      "CLOUDINARY_FORBIDDEN",
      "The Cloudinary API key is not allowed to upload images (missing permission)",
    );
  }
  if (httpCode === 401) {
    return new AppError(
      503,
      "CLOUDINARY_AUTH_FAILED",
      "Image storage rejected the server's credentials (check the Cloudinary settings)",
    );
  }
  if (httpCode === 400) {
    return new AppError(422, "UPLOAD_REJECTED", "The image could not be processed; try another file");
  }
  return new AppError(502, "UPLOAD_FAILED", "Image upload failed");
}

/**
 * Checks the Cloudinary credentials once at startup, so a wrong cloud name or key
 * shows up in the server log instead of on the first upload.
 */
export async function verifyCloudinaryCredentials(): Promise<void> {
  if (!cloudinaryEnabled) {
    logger.warn("Cloudinary is not configured: image uploads are disabled");
    return;
  }
  try {
    await cloudinary.api.ping();
    logger.info({ cloudName: env.CLOUDINARY_CLOUD_NAME }, "Cloudinary credentials verified");
  } catch (err) {
    const e = err as { error?: { message?: string; http_code?: number } };
    logger.error(
      { cloudName: env.CLOUDINARY_CLOUD_NAME, httpCode: e?.error?.http_code, reason: e?.error?.message },
      "Cloudinary rejected the configured credentials: image uploads will fail. " +
        "Check CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET.",
    );
  }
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
            const httpCode = err?.http_code;
            logger.error({ httpCode, reason: err?.message }, "Cloudinary upload failed");
            return reject(uploadError(httpCode));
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
