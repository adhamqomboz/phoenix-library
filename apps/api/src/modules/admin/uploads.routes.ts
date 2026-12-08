import { uploadQuerySchema } from "@phoenix/shared";
import { Router } from "express";
import multer from "multer";

import { db } from "../../db";
import { recordAudit } from "../../lib/audit";
import { deleteCloudinaryImage, MAX_IMAGE_BYTES, uploadImageBuffer } from "../../lib/cloudinary";
import { badRequest } from "../../lib/errors";
import { authenticate, requireRole } from "../../middlewares/auth";
import { validate, validQuery } from "../../middlewares/validate";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_IMAGE_BYTES },
});

export const uploadsRouter = Router();

uploadsRouter.use(authenticate, requireRole("librarian", "admin"));

uploadsRouter.post(
  "/",
  validate({ query: uploadQuerySchema }),
  upload.single("file"),
  async (req, res) => {
    const { folder } = validQuery(req, uploadQuerySchema);
    const result = await uploadImageBuffer(req.file, folder);
    await recordAudit(db, {
      actorId: req.user!.id,
      action: "upload_image",
      entityType: "upload",
      entityId: result.publicId,
      details: { after: result },
      ip: req.ip,
    });
    res.status(201).json(result);
  },
);

uploadsRouter.delete("/*publicId", async (req, res) => {
  const raw = (req.params as { publicId?: string | string[] }).publicId;
  const publicId = Array.isArray(raw) ? raw.join("/") : (raw ?? "");
  const decoded = decodeURIComponent(publicId).trim();
  if (!decoded) throw badRequest("publicId is required");

  await deleteCloudinaryImage(decoded);
  await recordAudit(db, {
    actorId: req.user!.id,
    action: "delete_image",
    entityType: "upload",
    entityId: decoded,
    details: { before: { publicId: decoded } },
    ip: req.ip,
  });
  res.status(204).end();
});
